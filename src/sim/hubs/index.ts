import type { HubLevel } from '../adventure';
import { buildHub1 } from './hub1';
import { buildHub2 } from './hub2';

const HUBS = [buildHub1, buildHub2];
export const buildHub = (i: number): HubLevel => HUBS[i]();
export const HUB_COUNT = HUBS.length;
