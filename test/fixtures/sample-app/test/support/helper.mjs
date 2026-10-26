// A stand-in for a file that checks borrow and that is not a check itself. A runner must not run it.
console.log('FAIL  this file is a helper and should never be run as a check');
process.exit(1);
