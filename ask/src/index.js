// Worker entry. The corpus is generated from the built site by scripts/build-ask-corpus.mjs.
import corpus from './corpus.json' with { type: 'json' };
import { makeWorker } from './handler.js';

export default makeWorker(corpus);
