// A sell answers "Submitted" before its PnL card exists, so wait for the card and then show it.
import { getPnl, getPnlEvm } from '../../services/dexService';

const read = (chain, mint) => (chain === 'solana' ? getPnl(mint) : getPnlEvm(chain, mint)).then((r) => (r && r.sale) || null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// call before selling: what the last sale was. undefined = could not read it
export const lastSale = (chain, mint) => read(chain, mint).catch(() => undefined);

export async function waitForSale(chain, mint, before) {
  const old = await before;
  if (old === undefined) return null;
  for (let i = 0; i < 24; i++) {
    await sleep(2500);
    const s = await read(chain, mint).catch(() => null);
    if (s && (!old || s.at !== old.at)) return s;
  }
  return null;
}
