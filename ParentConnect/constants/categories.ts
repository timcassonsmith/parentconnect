export interface Category {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  bgColor: string;
  subcategories: string[];
}

export const CATEGORIES: Category[] = [
  {
    id: 'medical',
    name: 'Medical',
    description: 'Find local healthcare professionals and services',
    icon: 'medkit',
    color: '#e74c3c',
    bgColor: '#fdecea',
    subcategories: ['GP', 'Paediatrician', 'Dentist', 'Hospital', 'Pharmacy'],
  },
  {
    id: 'fun',
    name: 'Fun & Events',
    description: 'Play, explore, and discover family fun near you',
    icon: 'happy',
    color: '#e67e22',
    bgColor: '#fef3e7',
    subcategories: ['Playground', 'Playgroups', 'Swimming', 'Sports', 'Library'],
  },
  {
    id: 'therapy',
    name: 'Therapy & Support',
    description: 'Access therapeutic services for your child',
    icon: 'heart',
    color: '#9b59b6',
    bgColor: '#f5eefe',
    subcategories: ['Occupational Therapy', 'Speech Therapy', 'Psychology', 'ABA Therapy'],
  },
  {
    id: 'education',
    name: 'Education',
    description: 'Schools, childcare and learning resources',
    icon: 'school',
    color: '#f39c12',
    bgColor: '#fef9e7',
    subcategories: ['Childcare', 'Kindergarten', 'Primary School', 'Tutoring'],
  },
  {
    id: 'tourism',
    name: 'Tourism & Attractions',
    description: 'Zoos, museums, theme parks and more',
    icon: 'camera',
    color: '#3498db',
    bgColor: '#ebf5fb',
    subcategories: ['Zoo', 'Museum', 'Theme Park', 'Aquarium'],
  },
];
