import {API_URL} from "../api/config";
import {
  parseCmsServiceList,
  parseGalleryList,
  parseNewsList,
  parseReviewList,
  type CmsService,
  type GalleryItemDto,
  type NewsItem,
  type ReviewDto,
} from "../types/cms";

export async function fetchPublicNews(): Promise<NewsItem[]> {
  try {
    const res = await fetch(`${API_URL}/api/news`);
    if (!res.ok) {
      console.error("News API error:", res.status, res.statusText);
      return [];
    }
    const data: unknown = await res.json();
    console.log("News fetched:", data);
    return parseNewsList(data);
  } catch (e) {
    console.error("News API error:", e);
    return [];
  }
}

export async function fetchPublicServices(): Promise<CmsService[]> {
  try {
    const res = await fetch(`${API_URL}/api/services`);
    if (!res.ok) {
      return [];
    }
    const data: unknown = await res.json();
    return parseCmsServiceList(data);
  } catch {
    return [];
  }
}

export async function fetchPublicGallery(): Promise<GalleryItemDto[]> {
  try {
    const res = await fetch(`${API_URL}/api/gallery`);
    if (!res.ok) {
      return [];
    }
    const data: unknown = await res.json();
    return parseGalleryList(data);
  } catch {
    return [];
  }
}

export async function fetchPublicReviews(): Promise<ReviewDto[]> {
  try {
    const res = await fetch(`${API_URL}/api/reviews`);
    if (!res.ok) {
      return [];
    }
    const data: unknown = await res.json();
    return parseReviewList(data);
  } catch {
    return [];
  }
}

export type NewReview = {
  name: string;
  rating: number;
  text: string;
  /** Honeypot: stays empty for real visitors. */
  website: string;
};

/** @returns true if the server accepted the review */
export async function submitReview(review: NewReview): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/reviews`, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(review),
    });
    return res.ok;
  } catch {
    return false;
  }
}
