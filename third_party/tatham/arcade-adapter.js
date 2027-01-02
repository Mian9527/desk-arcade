/* Overrides the upstream DOM controls; upstream drawing and rules are intact. */
function initPuzzle() {
    onscreen_canvas = document.getElementById('puzzlecanvas');
    offscreen_canvas = document.createElement('canvas');
    ctx = offscreen_canvas.getContext('2d', {alpha:false});
    // Size is explicitly set by the shell, independent of hidden menu geometry.
    containing_div = null; resizable_div = null;
    timer_callback = Module.cwrap('timer_callback', null, ['number']);
    prefs_load_callback = Module.cwrap('prefs_load_callback', null, ['number','string']);
}
function post_init() {
    var save = Module.cwrap('get_save_file', 'number', []);
    var release = Module.cwrap('free_save_file', null, ['number']);
    var load = Module.cwrap('arcade_load', 'string', ['string']);
    var fresh = Module.cwrap('arcade_new', 'string', ['string']);
    var status = Module.cwrap('arcade_status', 'number', []);
    var cmd = Module.cwrap('command', null, ['number']);
    var down = Module.cwrap('mousedown', 'boolean', ['number','number','number']);
    var move = Module.cwrap('mousemove', 'boolean', ['number','number','number']);
    var up = Module.cwrap('mouseup', 'boolean', ['number','number','number']);
    var key = Module.cwrap('key', 'boolean', ['number','string','string','number','number','number']);
    var size = Module.cwrap('resize_puzzle', null, ['number','number']);
    var api = {
        save:function(){var p=save();try{return UTF8ToString(p);}finally{release(p);}},
        load:function(s){var err=load(s);if(err)throw Error(err);},
        newGame:function(s){var err=fresh(s);if(err)throw Error(err);},
        status:status,
        command:function(n){if([6,7,8,9].indexOf(n)<0)throw Error('Unsupported command');cmd(n);},
        pointer:function(type,x,y,button){return(type==='down'?down:type==='up'?up:move)(x,y,button);},
        key:function(code,name,text,shift,ctrl){return key(code,name,text,0,+!!shift,+!!ctrl);},
        resize:function(w,h){size(w,h);},
        scale:function(){return fe_scale;},
        tick:function(){timer_callback(1);}
    };
    window.TathamReady(api);
}
