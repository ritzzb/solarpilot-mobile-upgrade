
export type Installer = {
  id: number | string
  name: string
  city: string
  state: string
  pincode: string
  category: string[]
  description: string
  services: string[]
  experience: string
  phone: string
  email: string
  demo: boolean
}

export const installers: Installer[] = [
  {
    id: 1,
    name: 'Sunrise Solar Solutions',
    city: 'Chhatrapati Sambhajinagar',
    state: 'Maharashtra',
    pincode: '431001',
    category: ['Residential', 'Commercial'],
    description: 'Demonstration listing for rooftop solar installation and project consultation.',
    services: ['Rooftop Solar', 'On-grid Systems', 'Solar Consultation'],
    experience: 'Demo profile',
    phone: '',
    email: '',
    demo: true,
  },
  {
    id: 2,
    name: 'GreenGrid Energy',
    city: 'Pune',
    state: 'Maharashtra',
    pincode: '411001',
    category: ['Residential', 'Commercial'],
    description: 'Demonstration listing for residential and commercial solar projects.',
    services: ['Residential Solar', 'Commercial Solar', 'System Design'],
    experience: 'Demo profile',
    phone: '',
    email: '',
    demo: true,
  },
  {
    id: 3,
    name: 'AgriSun Power',
    city: 'Nashik',
    state: 'Maharashtra',
    pincode: '422001',
    category: ['Agricultural'],
    description: 'Demonstration listing for agricultural solar and irrigation solutions.',
    services: ['Solar Pumps', 'Agricultural Solar', 'Solar Consultation'],
    experience: 'Demo profile',
    phone: '',
    email: '',
    demo: true,
  },
  {
    id: 4,
    name: 'BrightRoof Solar',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400001',
    category: ['Residential'],
    description: 'Demonstration listing for rooftop solar planning and installation.',
    services: ['Rooftop Solar', 'On-grid Systems', 'Maintenance'],
    experience: 'Demo profile',
    phone: '',
    email: '',
    demo: true,
  },
  {
    id: 5,
    name: 'PowerNest Energy',
    city: 'Nagpur',
    state: 'Maharashtra',
    pincode: '440001',
    category: ['Commercial', 'Agricultural'],
    description: 'Demonstration listing for commercial and agricultural solar solutions.',
    services: ['Commercial Solar', 'Solar Pumps', 'System Design'],
    experience: 'Demo profile',
    phone: '',
    email: '',
    demo: true,
  },
  {
    id: 6,
    name: 'EcoRay Solar',
    city: 'Satara',
    state: 'Maharashtra',
    pincode: '415001',
    category: ['Residential', 'Agricultural'],
    description: 'Demonstration listing for residential and farm solar requirements.',
    services: ['Rooftop Solar', 'Solar Pumps', 'Consultation'],
    experience: 'Demo profile',
    phone: '',
    email: '',
    demo: true,
  },
]
