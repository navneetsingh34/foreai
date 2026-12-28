// The signed-in customer's saved listings and collections (backend /api/v1/saved).

import { api } from "./api";
import type { Account } from "./account";
import type { ListingCard } from "./listings";

export type Collection = {
  id: string;
  name: string;
  isDefault: boolean;
  listingIds: string[];
  coverPhotoIds: string[];
};

export type CollectionItems = {
  collection: { id: string; name: string; isDefault: boolean };
  items: ListingCard[];
  /** Saved listings that are no longer on the site (sold, withdrawn or unpublished). */
  unavailable: number;
};

type Overview = { collections: Collection[] };

const body = (method: string, data: unknown): RequestInit => ({ method, body: JSON.stringify(data) });

export const saved = {
  overview: () => api<Overview>("/saved").then((r) => r.collections),
  items: (collectionId: string) => api<CollectionItems>(`/saved/collections/${collectionId}`),
  create: (name: string) => api<{ id: string; name: string }>("/saved/collections", body("POST", { name })),
  rename: (id: string, name: string) => api(`/saved/collections/${id}`, body("PATCH", { name })),
  remove: (id: string) => api(`/saved/collections/${id}`, { method: "DELETE" }),
  /** Puts the listing in exactly these collections; an empty list unsaves it. */
  setListing: (listingId: string, collectionIds: string[]) =>
    api<Overview>(`/saved/listings/${listingId}`, body("PUT", { collectionIds })).then((r) => r.collections),
  removeFrom: (collectionId: string, listingId: string) =>
    api(`/saved/collections/${collectionId}/listings/${listingId}`, { method: "DELETE" }),
  clear: (collectionId: string) => api(`/saved/collections/${collectionId}/listings`, { method: "DELETE" }),
  removeAll: () => api("/saved", { method: "DELETE" }),
  setAlerts: (enabled: boolean) => api<{ account: Account }>("/saved/alerts", body("PATCH", { enabled })).then((r) => r.account),
  updateName: (name: string) => api<{ account: Account }>("/saved/profile", body("PATCH", { name })).then((r) => r.account),
};
