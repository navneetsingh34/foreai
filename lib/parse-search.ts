// Turns a plain-words request ("3 bed in Meridian under 450k") into listing filters, using simple rules (no AI involved).

const PLACES = ["Coeur d'Alene", "Coeur d’Alene", "Idaho Falls", "Boise", "Meridian", "Nampa", "Caldwell", "Eagle", "Twin Falls", "Pocatello", "Kuna", "Star", "Canyon", "Ada", "Kootenai", "Bannock", "Bonneville"];

export type ParsedSearch = { params: Record<string, string>; chips: string[] };

export function parseSearch(text: string): ParsedSearch {
  const params: Record<string, string> = {};
  const chips: string[] = [];
  const t = text.toLowerCase();

  if (/bank[- ]?owned|foreclos|\breo\b/.test(t)) {
    params.listingType = "foreclosure";
    chips.push("Bank-owned");
  } else if (/auction|trustee|sheriff|defaulted/.test(t)) {
    params.listingType = "defaulted_auction";
    chips.push("Auction");
  } else if (/open market|for sale|regular/.test(t)) {
    params.listingType = "open_for_sale";
    chips.push("Open market");
  }

  const beds = t.match(/(\d)\s*\+?\s*(?:bed(?:room)?s?|br|bd)\b/);
  if (beds && /(?:at most|max(?:imum)?|up to|no more than)\s*$/.test(t.slice(0, beds.index))) {
    params.maxBeds = beds[1];
    chips.push(`At most ${beds[1]} beds`);
  } else if (beds) {
    params.minBeds = beds[1];
    chips.push(`${beds[1]}+ beds`);
  }

  const price = t.match(/(?:under|below|less than|up to|max|<)\s*\$?\s*([\d,.]+)\s*(k\b|m\b|million\b)?(?![\d,.]|\s*(?:bed|br\b|bd\b|bath))/);
  if (price) {
    let n = parseFloat(price[1].replace(/,/g, ""));
    if (price[2] === "k") n *= 1_000;
    else if (price[2]) n *= 1_000_000;
    if (n > 0) {
      params.maxPrice = String(Math.round(n));
      chips.push(`Up to $${Math.round(n).toLocaleString("en-US")}`);
    }
  }

  const place = PLACES.find((p) => new RegExp(`\\b${p.toLowerCase()}\\b`).test(t));
  if (place) {
    params.q = place;
    chips.push(place);
  }

  if (/newest|latest|recent/.test(t)) params.sort = "newest";
  else if (/cheap|lowest|affordable/.test(t)) params.sort = "price_asc";

  return { params, chips };
}
