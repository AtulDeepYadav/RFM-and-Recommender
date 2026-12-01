// Writes sample-data/sample_100_customers.csv in the app's expected format.
import { writeFileSync } from 'node:fs';
import { generateSample, TEMPLATE_HEADER } from '../src/lib/sampleData';

const rows = generateSample(100).slice(0, -3); // drop the 3 deliberately dirty rows
const esc = (v: unknown) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const csv = [TEMPLATE_HEADER.join(','), ...rows.map((r) => TEMPLATE_HEADER.map((h) => esc((r as unknown as Record<string, unknown>)[h])).join(','))].join('\n');
writeFileSync('sample-data/sample_100_customers.csv', csv + '\n');
console.log(`wrote ${rows.length} rows`);
