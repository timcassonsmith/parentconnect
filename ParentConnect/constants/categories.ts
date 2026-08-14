export interface Subcategory {
  id: string;
  label: string;
  icon: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  bgColor: string;
  subcategories: Subcategory[];
}

export const CATEGORIES: Category[] = [
  {
    id: 'medical',
    name: 'Medical',
    description: 'Find local healthcare professionals and services',
    icon: 'medkit',
    color: '#2563eb',
    bgColor: '#eff6ff',
    subcategories: [
      { id: 'GP', label: 'GP', icon: 'medkit' },
      { id: 'Hospital', label: 'Hospital', icon: 'business' },
      { id: 'ENT', label: 'ENT', icon: 'ear-outline' },
      { id: 'Paediatrician', label: 'Pead', icon: 'happy' },
    ],
  },
  {
    id: 'fun',
    name: 'Fun & Events',
    description: 'Play, explore, and discover family fun near you',
    icon: 'happy',
    color: '#e67e22',
    bgColor: '#fef3e7',
    subcategories: [
      { id: 'Playground', label: 'Playground', icon: 'leaf' },
      { id: 'Playgroups', label: 'Playgroups', icon: 'people' },
      { id: 'Swimming', label: 'Swimming', icon: 'water' },
      { id: 'Sports', label: 'Sports', icon: 'football' },
      { id: 'Library', label: 'Library', icon: 'book' },
    ],
  },
  {
    id: 'therapy',
    name: 'Therapy & Support',
    description: 'Access therapeutic services for your child',
    icon: 'heart',
    color: '#9b59b6',
    bgColor: '#f5eefe',
    subcategories: [
      { id: 'Occupational Therapy', label: 'OT', icon: 'hand-left' },
      { id: 'Speech Therapy', label: 'Speech', icon: 'chatbubbles' },
      { id: 'Psychology', label: 'Psychology', icon: 'heart' },
      { id: 'ABA Therapy', label: 'ABA', icon: 'grid' },
    ],
  },
  {
    id: 'education',
    name: 'Education',
    description: 'Schools, childcare and learning resources',
    icon: 'school',
    color: '#f39c12',
    bgColor: '#fef9e7',
    subcategories: [
      { id: 'Childcare', label: 'Childcare', icon: 'home' },
      { id: 'Kindergarten', label: 'Kindy', icon: 'color-palette' },
      { id: 'Primary School', label: 'Primary', icon: 'school' },
      { id: 'Tutoring', label: 'Tutoring', icon: 'pencil' },
    ],
  },
  {
    id: 'tourism',
    name: 'Tourism & Attractions',
    description: 'Zoos, museums, theme parks and more',
    icon: 'camera',
    color: '#3498db',
    bgColor: '#ebf5fb',
    subcategories: [
      { id: 'Zoo', label: 'Zoo', icon: 'paw' },
      { id: 'Museum', label: 'Museum', icon: 'business' },
      { id: 'Theme Park', label: 'Theme Park', icon: 'rocket' },
      { id: 'Aquarium', label: 'Aquarium', icon: 'fish' },
    ],
  },
];

/** Resolve subcategory search key from id */
export function subcategorySearchKey(sub: Subcategory): string {
  return sub.id;
}
