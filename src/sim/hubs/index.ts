import type { HubLevel } from '../adventure';
import { buildHub1 } from './hub1';

const HUBS = [buildHub1];
export const buildHub = (i: number): HubLevel => HUBS[i]();
export const HUB_COUNT = HUBS.length;
