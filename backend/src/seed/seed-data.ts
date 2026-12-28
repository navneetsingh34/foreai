// Seed data from the FOREAI Admin Panel Data Spec v1.0, Appendices B, C and D.

const PT = 'America/Los_Angeles';
const MT = 'America/Boise';

/** Appendix C: these counties are on Pacific time; everything else is Mountain. */
const PACIFIC = new Set([
  'Benewah', 'Bonner', 'Boundary', 'Clearwater', 'Idaho', 'Kootenai', 'Latah', 'Lewis', 'Nez Perce', 'Shoshone',
]);

const COUNTY_NAMES = [
  'Ada', 'Adams', 'Bannock', 'Bear Lake', 'Benewah', 'Bingham', 'Blaine', 'Boise', 'Bonner', 'Bonneville',
  'Boundary', 'Butte', 'Camas', 'Canyon', 'Caribou', 'Cassia', 'Clark', 'Clearwater', 'Custer', 'Elmore',
  'Franklin', 'Fremont', 'Gem', 'Gooding', 'Idaho', 'Jefferson', 'Jerome', 'Kootenai', 'Latah', 'Lemhi',
  'Lewis', 'Lincoln', 'Madison', 'Minidoka', 'Nez Perce', 'Oneida', 'Owyhee', 'Payette', 'Power', 'Shoshone',
  'Teton', 'Twin Falls', 'Valley', 'Washington',
];

export const COUNTIES = COUNTY_NAMES.map((name) => ({
  name,
  defaultTz: PACIFIC.has(name) ? PT : MT,
  isMvp: name === 'Ada' || name === 'Canyon',
}));

type SourceSeed = {
  name: string;
  website: string;
  category: string;
  role: 'listing_source' | 'enrichment' | 'partner_only' | 'paid_future';
  feedsListingType: string | null;
  notes: string | null;
};

/** Appendix B (28 rows: the 27 catalog sources plus Canyon County Sheriff). "notes" = what staff can copy. */
export const SOURCES: SourceSeed[] = [
  { name: 'Pioneer Lender Trustee Services', website: 'https://pioneerlts.com/foreclosure-calendar/', category: 'Trustee', role: 'listing_source', feedsListingType: 'defaulted_auction', notes: 'Address, file no., county, NOD date + PDF, NOD amount, sale date/time/zone, location, opening bid, result, photo' },
  { name: 'HWM Law Firm', website: 'https://hwmlawfirm.com/foreclosures/', category: 'Law firm', role: 'listing_source', feedsListingType: 'defaulted_auction', notes: 'Sales the firm handles; verify columns by hand' },
  { name: 'Skinner Fawcett', website: 'https://skinnerfawcett.com', category: 'Law firm', role: 'partner_only', feedsListingType: 'defaulted_auction', notes: 'No public list; contact the firm' },
  { name: 'Idaho Public Notices', website: 'https://idahopublicnotices.com', category: 'Government', role: 'listing_source', feedsListingType: 'defaulted_auction', notes: 'Full notice text: parties, deed of trust + instrument, legal description, address, default, amount owing, sale date/time/place' },
  { name: 'Idaho Press Association (Column)', website: 'https://idaho.column.us/search', category: 'Government', role: 'listing_source', feedsListingType: 'defaulted_auction', notes: 'Same notice text' },
  { name: 'Ada County Recorder', website: 'https://adacounty.id.gov/clerk/property-records/', category: 'Government', role: 'enrichment', feedsListingType: 'defaulted_auction', notes: "NOD, notice of sale, trustee's deed: dates, instrument nos., parties" },
  { name: 'Canyon County Recorder', website: 'https://canyoncounty.id.gov/elected-officials/clerk/recorder/', category: 'Government', role: 'enrichment', feedsListingType: 'defaulted_auction', notes: 'Same as Ada Recorder' },
  { name: 'Ada County Assessor', website: 'https://adacountyassessor.org/propsys/', category: 'Government', role: 'enrichment', feedsListingType: 'all', notes: 'Parcel, owner, legal description, acreage, assessed value, building facts' },
  { name: 'Canyon County Assessor', website: 'https://id-canyon.publicaccessnow.com/Assessor.aspx', category: 'Government', role: 'enrichment', feedsListingType: 'all', notes: 'Parcel, owner (free login), legal description, values' },
  { name: 'Ada County GIS', website: 'https://gisprod.adacounty.id.gov', category: 'GIS', role: 'enrichment', feedsListingType: 'all', notes: 'Parcel boundary, lat/long' },
  // TODO(spec Appendix B): the catalog URL is truncated ("canyoncounty.id.gov/.../assessment-information/") and
  // "needs correcting to map viewer" — replace with the real GIS viewer URL.
  { name: 'Canyon County GIS', website: 'https://canyoncounty.id.gov/', category: 'GIS', role: 'enrichment', feedsListingType: 'all', notes: 'Parcel maps (URL needs correcting to map viewer)' },
  { name: 'Ada County Sheriff', website: 'https://adacounty.id.gov/sheriff/tag/real-property-sale/', category: 'Government', role: 'listing_source', feedsListingType: 'defaulted_auction', notes: 'Case no., court, parties, sale date/time/place, address, legal description, redemption' },
  { name: 'Canyon County Sheriff', website: 'https://canyoncounty.id.gov', category: 'Government', role: 'listing_source', feedsListingType: 'defaulted_auction', notes: 'NOSS PDFs. Same as Ada Sheriff (added: not in original catalog)' },
  { name: 'Ada County Treasurer', website: 'https://adacounty.id.gov/treasurer/property-auction-tax-delinquencies/', category: 'Government', role: 'listing_source', feedsListingType: 'defaulted_auction', notes: 'Parcel, address, minimum bid, REDEEMED flag' },
  { name: 'Canyon County Treasurer', website: 'https://canyoncounty.id.gov/elected-officials/treasurer/tax-deed/', category: 'Government', role: 'listing_source', feedsListingType: 'defaulted_auction', notes: 'Parcel + legal description (PDF), sale terms' },
  { name: 'TitleOne', website: 'https://titleonecorp.com', category: 'Title', role: 'partner_only', feedsListingType: 'defaulted_auction', notes: 'Feed if partnership agreed' },
  { name: 'Alliance Title', website: 'https://alliancetitle.com', category: 'Title', role: 'partner_only', feedsListingType: 'defaulted_auction', notes: 'Acts as trustee; feed if agreed' },
  { name: 'First American Title', website: 'https://firstam.com/title/', category: 'Title', role: 'partner_only', feedsListingType: null, notes: null },
  { name: 'Fidelity National Title', website: 'https://fntic.com', category: 'Title', role: 'partner_only', feedsListingType: null, notes: null },
  { name: 'Auction.com', website: 'https://auction.com', category: 'Marketplace', role: 'listing_source', feedsListingType: 'defaulted_auction, foreclosure', notes: 'Address, beds/baths/sqft, auction date, opening bid, est. value, occupancy (login)' },
  { name: 'Xome', website: 'https://xome.com', category: 'Marketplace', role: 'listing_source', feedsListingType: 'defaulted_auction, foreclosure', notes: "Address, beds/baths/sqft, auction type, date/time, starting bid, reserve, buyer's premium, financing" },
  { name: 'Hubzu', website: 'https://hubzu.com', category: 'Marketplace', role: 'listing_source', feedsListingType: 'foreclosure', notes: 'Online REO auctions' },
  { name: 'HomePath (Fannie Mae)', website: 'https://homepath.com', category: 'Government REO', role: 'listing_source', feedsListingType: 'foreclosure', notes: 'List price, beds/baths/sqft, status, agent' },
  { name: 'HomeSteps (Freddie Mac)', website: 'https://homesteps.com', category: 'Government REO', role: 'listing_source', feedsListingType: 'foreclosure', notes: 'List price, facts, agent' },
  { name: 'ATTOM Data', website: 'https://attomdata.com', category: 'Commercial', role: 'paid_future', feedsListingType: 'all', notes: 'API, paid' },
  { name: 'PropertyRadar', website: 'https://propertyradar.com', category: 'Commercial', role: 'paid_future', feedsListingType: 'all', notes: 'Subscription' },
  { name: 'PropStream', website: 'https://propstream.com', category: 'Commercial', role: 'paid_future', feedsListingType: 'all', notes: 'Subscription' },
  { name: 'CoreLogic (ICE)', website: 'https://corelogic.com', category: 'Commercial', role: 'paid_future', feedsListingType: 'all', notes: 'License' },
];

type ExampleSeed = {
  property: Record<string, unknown> & { county: string };
  listing: Record<string, unknown> & { source: string };
  parties?: { role: string; name: string; isPublic: boolean }[];
  /** Appendix D "_test" note. */
  test?: string;
};

/** Appendix D: real public listings observed 19 Oct 2026 (private names left out). Loaded unpublished. */
export const EXAMPLES: ExampleSeed[] = [
  {
    property: { addressStreet: '401 E 52nd St', city: 'Garden City', zip: null, county: 'Ada' },
    listing: {
      listingType: 'defaulted_auction', saleType: 'trustee_sale', sourceStatusRaw: 'Reverted to Lender', status: 'sold',
      saleDate: '2026-09-04', saleTime: '13:00', saleTz: MT, auctionFormat: 'in_person', openingBid: 1200000,
      fileNumber: 'PLTS104438', amountOwing: 1700000, amountOwingAsOf: null, paymentTerms: "Cashier's check",
      source: 'Pioneer Lender Trustee Services', sourceUrl: 'https://pioneerlts.com/foreclosure-calendar/', sourceRef: 'PLTS104438',
    },
    test: 'amount_owing_as_of missing -> must fail CHECK; staff must enter the NOD date',
  },
  {
    property: { addressStreet: '2025 Highway 2', city: 'Sandpoint', county: 'Bonner' },
    listing: {
      listingType: 'defaulted_auction', saleType: 'trustee_sale', sourceStatusRaw: 'Bankruptcy Hold', status: 'on_hold',
      saleDate: '2026-02-11', saleTime: '13:00', saleTz: PT, auctionFormat: 'in_person', openingBid: null, openingBidNote: 'N/A',
      fileNumber: 'PLTS104278', source: 'Pioneer Lender Trustee Services', sourceUrl: 'https://pioneerlts.com/foreclosure-calendar/',
    },
    test: "Pacific time county; null bid shows 'Not announced'",
  },
  {
    property: {
      addressStreet: '15159 Vanita Ct', city: 'Caldwell', zip: '83607', county: 'Canyon',
      legalDescription: 'Lot 2, Block 3, Vanal Heights Subdivision, Book 6 of Plats, Page 1',
    },
    listing: {
      listingType: 'defaulted_auction', saleType: 'sheriff_sale', status: 'sold',
      saleDate: '2026-08-12', saleTime: '09:00', saleTz: MT,
      saleLocation: 'Main Lobby, Canyon County Courthouse, 1115 Albany St, Caldwell, ID 83605',
      auctionFormat: 'in_person', caseNumber: 'CV14-26-03258', sheriffCaseNumber: '26-004316',
      court: 'Third Judicial District, Canyon County', redemptionPeriod: '6 months after sale (Idaho Code 11-402)',
      source: 'Canyon County Sheriff',
      sourceUrl: 'https://www.canyoncounty.id.gov/wp-content/uploads/2026/07/26-004316-NOSS-CARLSON.pdf',
    },
    parties: [{ role: 'plaintiff', name: 'Sunwest Mortgage Company, Inc.', isPublic: true }],
  },
  {
    property: {
      addressStreet: '4622 Gap Creek Ave', city: 'Caldwell', county: 'Canyon',
      beds: 3, baths: 2.5, sqft: 1966, propertyType: 'single_family',
    },
    listing: {
      listingType: 'defaulted_auction', saleType: 'trustee_sale', status: 'active',
      saleDate: '2026-12-03', saleTime: '11:00', saleTz: MT, auctionFormat: 'in_person',
      openingBid: null, openingBidNote: 'TBD', buyerPremium: "No buyer's premium", paymentTerms: 'Cash only',
      source: 'Xome', sourceUrl: 'https://www.xome.com/auctions/listing/ID',
    },
  },
  {
    property: { addressStreet: '33 W Idaho Ave', city: 'Meridian', zip: '83642', county: 'Ada', parcelNumber: 'R0406020075' },
    listing: {
      listingType: 'defaulted_auction', saleType: 'tax_deed', status: 'withdrawn',
      openingBid: null, openingBidNote: 'TBD', redemptionPeriod: 'Owner may redeem until the property is offered',
      source: 'Ada County Treasurer', sourceUrl: 'https://adacounty.id.gov/treasurer/?p=29', sourceRef: 'R0406020075',
    },
    test: 'historic list; use for parcel de-dup test',
  },
];
