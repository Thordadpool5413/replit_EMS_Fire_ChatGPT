import { gunzipSync } from 'node:zlib';
import {readFileSync} from './directBuildReads';
import type { FemaPublicAssistanceEdition } from '../src/services/femaPublicAssistance';

export const femaPublicAssistanceEdition = JSON.parse(
  gunzipSync(
    readFileSync(new URL('./data/fema-public-assistance-e.json.gz', import.meta.url)),
  ).toString(),
) as FemaPublicAssistanceEdition;
