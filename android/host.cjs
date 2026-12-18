'use strict';
// An app killed by Android cannot run onDestroy. The parent owns this pipe.
process.stdin.once('end', () => process.kill(process.pid, 'SIGTERM'));
process.stdin.resume();
