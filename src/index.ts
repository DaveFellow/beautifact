// Public surface of the beautifact library.
export type * from './types.js';
export { build } from './build.js';
export { adapterWatchList, createConfig, legend, watchAdd, writeConfig } from './config.js';
export { diff, exportFeature, identify, index, status } from './commands.js';
export { startWatcher } from './watch.js';
export { init } from './init.js';
