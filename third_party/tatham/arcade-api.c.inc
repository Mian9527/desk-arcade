/* Local adapter, appended to upstream emcc.c at build time. MIT licence. */
int arcade_status(void) { return midend_status(me); }
const char *arcade_new(const char *id) {
    const char *err = midend_game_id(me, id);
    if (err) return err;
    midend_new_game(me);
    resize(); midend_redraw(me); update_permalinks(); post_move();
    return NULL;
}
struct arcade_read_ctx { const char *text; size_t left; };
static bool arcade_read(void *vctx, void *buf, int len) {
    struct arcade_read_ctx *ctx = vctx;
    if (len < 0 || (size_t)len > ctx->left) return false;
    memcpy(buf, ctx->text, len); ctx->text += len; ctx->left -= len;
    return true;
}
const char *arcade_load(const char *text) {
    struct arcade_read_ctx ctx = {text, strlen(text)};
    const char *err = midend_deserialise(me, arcade_read, &ctx);
    if (!err) { resize(); midend_redraw(me); update_permalinks(); post_move(); }
    return err;
}
