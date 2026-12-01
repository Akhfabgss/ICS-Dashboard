export interface RegistrySetRecord {
  id: string;
  name: string;
  slug: string;
  category_name: string | null;
  sub_type: string | null;
  language: string | null;
  release_year: number | null;
  total_cards_in_set: number;
  banner_image_url: string | null;
  description: string | null;
  status: 'Active' | 'Inactive';
  created_at?: string;
  updated_at?: string;
  registered_slabs?: number;
  unique_variants_graded?: number;
}

export function generateSetSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}