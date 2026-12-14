// Kitchen Memorandum page: lets the scan be opened full size.
import { enlarge } from './site.js';

document.getElementById('memo-btn').addEventListener('click', () =>
  enlarge('scans/memorandum.webp', 'Memorandum from Wilfred Carle, April 8, 1995', { readable: true }));
