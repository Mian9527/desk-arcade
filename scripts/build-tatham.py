"""Rebuild the five pinned MIT engines. Requires Emscripten 3.1.74 (emcc.py)."""
import argparse, hashlib, json, os, pathlib, subprocess, sys, tempfile
ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'third_party/tatham'
OUT = ROOT / 'release/public/tatham/vendor'
GAMES = ['bridges', 'net', 'lightup', 'loopy', 'galaxies']
CORE = 'combi divvy draw-poly drawing dsf findloop grid latin laydomino loopgen malloc matching midend misc penrose penrose-legacy ps random sort tdq tree234 version hat spectre'.split()
EXPORTS = ['main','mouseup','mousedown','mousemove','key','timer_callback','command','get_text_format','free_text_format','get_save_file','free_save_file','load_game','dlg_return_sval','dlg_return_ival','resize_puzzle','restore_puzzle_size','rescale_puzzle','prefs_load_callback','malloc','free','arcade_status','arcade_load','arcade_new']
def board_drawing(file):
    """Keep the upstream fallback in the pinned JS, e.g. for headless runs."""
    js = file.read_text(encoding="utf8")
    args = {
        "rect": "x,y,w,h,colour,fe_scale",
        "circle": "x,y,r,fill,outline",
        "text": "x,y,colour,fontsize,UTF8ToString(text)",
        "poly": "npoints,fill,outline,i=>getValue(pointptr+i*4,'i32')",
    }
    primitives = {"bridges": ("rect","circle","text"), "net": ("rect","poly"),
                  "lightup": ("rect","circle","text"), "loopy": ("circle","text"),
                  "galaxies": ("rect","circle")}
    for name in primitives[file.stem]:
        pos = js.index("{", js.index("function _js_canvas_draw_" + name + "(")) + 1
        hook = f"\n  if (window.PuzzleArt && window.PuzzleArt.{name}(ctx,{args[name]}) !== false) return;"
        js = js[:pos] + hook + js[pos:]
    file.write_bytes(js.encode("utf8"))

def main():
    p=argparse.ArgumentParser();p.add_argument('--emcc',required=True);args=p.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='tatham-') as tmp:
        tmp=pathlib.Path(tmp)
        c=tmp/'arcade-emcc.c';c.write_text((SOURCE/'emcc.c').read_text(encoding='utf8')+'\n'+(SOURCE/'arcade-api.c.inc').read_text(encoding='utf8'),encoding='utf8')
        pre=tmp/'pre.js';pre.write_text((SOURCE/'emccpre.js').read_text(encoding='utf8')+'\n'+(SOURCE/'arcade-adapter.js').read_text(encoding='utf8'),encoding='utf8')
        compiler=[sys.executable,args.emcc] if args.emcc.endswith('.py') else [args.emcc]
        base=['-O2','--minify','0','-I'+str(SOURCE),'-sWASM_BIGINT=1','-sALLOW_MEMORY_GROWTH=1','-sENVIRONMENT=web','-sEXPORTED_FUNCTIONS='+json.dumps(['_'+x for x in EXPORTS]),'-sEXPORTED_RUNTIME_METHODS=["cwrap"]','-sMIN_SAFARI_VERSION=150000','-sSTRICT_JS=1','--pre-js',str(pre),'--js-library',str(SOURCE/'emcclib.js')]
        objects=[]
        for name in CORE:
            obj=tmp/(name+'.o');subprocess.run(compiler+['-O2','-I'+str(SOURCE),'-c',str(SOURCE/(name+'.c')),'-o',str(obj)],check=True);objects.append(str(obj))
        for game in GAMES:
            subprocess.run(compiler+base+[str(SOURCE/(game+'.c')),str(c)]+objects+['-o',str(OUT/(game+'.js'))],check=True)
            board_drawing(OUT/(game+'.js'))
            print('Built',game,flush=True)
    manifest={'upstream':'452591b64bd16486d92839bcf2a5be337dd7e54a','adapter':1,'emscripten':'3.1.74','files':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(OUT.iterdir()) if p.suffix in ('.js','.wasm')}}
    (OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
if __name__=='__main__': main()
