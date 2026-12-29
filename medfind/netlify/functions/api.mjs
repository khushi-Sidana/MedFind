import { getStore } from '@netlify/blobs';
import storeMod from '../../lib/store.js';
import handlerMod from '../../lib/handler.js';

const { createNetlifyBlobsAdapter } = storeMod;
const { createApiHandler } = handlerMod;

let apiHandler = null;

function getHandler() {
  if (!apiHandler) {
    const adapter = createNetlifyBlobsAdapter(getStore, 'medfind');
    apiHandler = createApiHandler(adapter);
  }
  return apiHandler;
}

export default async (request) => {
  return getHandler()(request);
};
