export type CollectionCategory =
  | "vinyl"
  | "books"
  | "cds"
  | "stickers"
  | "video_games"
  | "board_games"
  | "comics"
  | "figures"
  | "movies"
  | "other";

export type ItemStatus = "owned" | "wishlist";
export type ImageSourceType = "upload" | "search" | "url" | "none";

export interface User {
  id: string;
  email: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface CollectionOwnerSummary {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
}

export interface Collection {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  category: CollectionCategory;
  custom_category_label: string | null;
  cover_image_url: string | null;
  is_private: boolean;
  created_at: string;
  updated_at: string;
  owned_count: number;
  wishlist_count: number;
  total_items: number;
  preview_images: string[];
  owner: CollectionOwnerSummary | null;
}

export interface Item {
  id: string;
  collection_id: string;
  title: string;
  status: ItemStatus;
  creator: string | null;
  brand: string | null;
  model_or_edition: string | null;
  release_year: number | null;
  condition: string | null;
  tags: string[];
  extra_attributes: Record<string, string>;
  notes: string | null;
  image_url: string | null;
  image_source: ImageSourceType;
  acquired_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ItemCounts {
  total: number;
  owned: number;
  wishlist: number;
}

export interface CollectionItemsResponse {
  items: Item[];
  total: number;
  available_tags: string[];
  counts: ItemCounts;
}

export interface UserDirectoryEntry {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
  created_at: string;
  visible_collections_count: number;
  owned_items_count: number;
  wishlist_items_count: number;
  categories: CollectionCategory[];
}

export interface UserProfileResponse {
  user: UserDirectoryEntry;
  is_self: boolean;
  collections: Collection[];
}

export interface UserItemSearchHit {
  item: Item;
  collection_id: string;
  collection_name: string;
  collection_category: CollectionCategory;
  collection_is_private: boolean;
}

export interface UserItemSearchResponse {
  username: string;
  query: string;
  total: number;
  results: UserItemSearchHit[];
}

export interface ImageSearchResult {
  url: string;
  thumbnail_url: string;
  title: string;
  source: string;
  width: number | null;
  height: number | null;
}

export interface ImageSearchResponse {
  query_used: string;
  results: ImageSearchResult[];
}

export interface UploadResponse {
  url: string;
  storage: string;
  content_type: string;
  size: number;
}

export interface ImportImageResponse {
  url: string;
  imported: boolean;
  storage: string;
}
