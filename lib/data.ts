export type MemberStatus = 'alive' | 'deceased';
export type Gender = 'male' | 'female' | 'other';

export interface FamilyMember {
  id: string;
  fullName: string;
  gender: Gender;
  avatar: string;
  dateOfBirth: string;
  address?: string;
  phone?: string;
  status: MemberStatus;
  dateOfDeath?: string;
  fatherId?: string | null;
  motherId?: string | null;
  spouseIds?: string[];
  isInLaw?: boolean;
  birthOrder?: string;
  occupation?: string;
}

export const familyMembers: FamilyMember[] = [
  {
    id: '1',
    fullName: 'Nguyễn Văn A',
    gender: 'male',
    avatar: 'https://picsum.photos/seed/nguyen-van-a/150/150',
    dateOfBirth: '1940-01-15',
    address: 'Hà Nội, Việt Nam',
    status: 'deceased',
    dateOfDeath: '2010-05-20',
    fatherId: null,
    motherId: null,
    spouseIds: [],
  },
  {
    id: '2',
    fullName: 'Nguyễn Văn B',
    gender: 'male',
    avatar: 'https://picsum.photos/seed/nguyen-van-b/150/150',
    dateOfBirth: '1965-08-22',
    address: 'Hà Nội, Việt Nam',
    phone: '0901234567',
    status: 'alive',
    fatherId: '1',
    motherId: null,
    spouseIds: [],
  },
  {
    id: '3',
    fullName: 'Nguyễn Thị C',
    gender: 'female',
    avatar: 'https://picsum.photos/seed/nguyen-thi-c/150/150',
    dateOfBirth: '1968-11-05',
    address: 'Hồ Chí Minh, Việt Nam',
    phone: '0912345678',
    status: 'alive',
    fatherId: '1',
    motherId: null,
    spouseIds: [],
  },
  {
    id: '4',
    fullName: 'Nguyễn Văn D',
    gender: 'male',
    avatar: 'https://picsum.photos/seed/nguyen-van-d/150/150',
    dateOfBirth: '1992-03-10',
    address: 'Đà Nẵng, Việt Nam',
    phone: '0987654321',
    status: 'alive',
    fatherId: '2',
    motherId: null,
    spouseIds: [],
  }
];
