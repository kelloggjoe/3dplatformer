import type { HubLevel } from '../adventure';
import { buildHub1 } from './hub1';
import { buildHub2 } from './hub2';
import { buildHub3 } from './hub3';

const HUBS = [buildHub1, buildHub2, buildHub3];
export const buildHub = (i: number): HubLevel => HUBS[i]();
export const HUB_COUNT = HUBS.length;
