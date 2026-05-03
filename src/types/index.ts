export interface CaseStudy {
  id: string
  title: string
  description: string
  service_type: 'hardware' | 'software' | 'industry' | 'webapps'
  result_stat: string | null
  client_type: string | null
  urls: { label: string; url: string }[]
  created_at: string
  images?: CaseStudyImage[]
}

export interface CaseStudyImage {
  id: string
  case_study_id: string
  image_url: string
  display_order: number
}

export interface CommunityPost {
  id: string
  author_name: string
  author_type: 'new_client' | 'existing_client' | 'anonymous'
  title: string
  content: string
  tags: string[]
  created_at: string
  images?: PostImage[]
  comments?: PostComment[]
  comment_count?: number
}

export interface PostImage {
  id: string
  post_id: string
  image_url: string
}

export interface PostComment {
  id: string
  post_id: string
  author_name: string
  is_team: boolean
  content: string
  created_at: string
}

export interface QuoteRequest {
  id?: string
  service_type: string
  needs: string[]
  timeline: string
  budget: string
  name: string
  email: string
  phone?: string
  extra_details?: string
  created_at: string
}

export type ServiceType = 'hardware' | 'software' | 'industry' | 'webapps'
