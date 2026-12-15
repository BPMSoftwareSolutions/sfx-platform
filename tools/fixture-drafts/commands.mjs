// API catalogue > New command > Declare the steps. The published object
// providers already handle identity-scoped gzip documents. Specialize their
// existing route forms for one fixture collection per signed-in person.
// No conversion path, capability declaration or client-supplied principal
// is used to choose the owner of that collection.
import { KEEP as put, READ as get, PATH } from '../frontend-kernel/keeping/commands.mjs';

const collection = 'explorer-v1';
function command(template, meaning) {
  const copy = JSON.parse(JSON.stringify(template), (_, value) => {
    if (value === PATH) return '^' + collection + '$';
    if (value === 'conversions/') return 'fixture-drafts/';
    if (typeof value !== 'string') return value;
    return value.replaceAll('sej-conversion', 'fixture-draft').replaceAll('SEJ_CONVERSION', 'FIXTURE_DRAFT');
  });
  copy.meaning = meaning;
  return copy;
}

export const KEEP = command(put, 'Save the signed-in person’s Explorer fixture drafts for all circuit revisions.');
export const READ = command(get, 'Read the signed-in person’s Explorer fixture drafts for all circuit revisions.');
