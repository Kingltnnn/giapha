'use client';

import { useState, useMemo, useEffect } from 'react';
import { Calendar, Users, Phone, MapPin, Plus, X, Cake, Flame, CalendarDays, Trash2, UserPlus, Camera, Lock, Briefcase, Info, User } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { familyMembers as initialMembers, FamilyMember, MemberStatus } from '@/lib/data';
import Image from 'next/image';
// @ts-ignore
import { Solar, Lunar } from 'lunar-javascript';
import Cropper from 'react-easy-crop';
import imageCompression from 'browser-image-compression';
import getCroppedImg from '@/lib/cropImage';
import { db, getFirebaseMessaging } from '@/lib/firebase';
import { collection, getDocs, addDoc, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { getToken } from 'firebase/messaging';
import FamilyTreeGraph from '@/components/FamilyTreeGraph';
import MemberDetailModal from '@/components/MemberDetailModal';
import QuickAddModal from '@/components/QuickAddModal';

interface CustomEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  isRecurring: boolean; // true: Mặc định (hàng năm), false: Tạm thời (chỉ năm nay)
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'events' | 'genealogy'>('events');
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [customEvents, setCustomEvents] = useState<CustomEvent[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newEvent, setNewEvent] = useState({ title: '', date: '', isRecurring: true });
  const [isMounted, setIsMounted] = useState(false);
  const [isQuickAddModalOpen, setIsQuickAddModalOpen] = useState(false);
  const [quickAddType, setQuickAddType] = useState<'parent' | 'children' | 'spouse'>('spouse');

  // Genealogy state
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [newMember, setNewMember] = useState<Partial<FamilyMember>>({
    fullName: '',
    gender: 'male',
    avatar: '',
    dateOfBirth: '',
    address: '',
    phone: '',
    status: 'alive',
    dateOfDeath: '',
    fatherId: '',
    motherId: '',
    spouseIds: [],
    isInLaw: false,
    birthOrder: '',
    occupation: ''
  });
  const [birthDay, setBirthDay] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [deathDay, setDeathDay] = useState('');
  const [deathMonth, setDeathMonth] = useState('');
  const [deathYear, setDeathYear] = useState('');

  // Image Crop State
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    
    // 1. Fetch Members
    const fetchMembers = async () => {
      try {
        if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
          setMembers(initialMembers);
          setIsLoading(false);
          return;
        }
        const querySnapshot = await getDocs(collection(db, 'members'));
        const membersData: FamilyMember[] = [];
        querySnapshot.forEach((doc) => {
          membersData.push({ id: doc.id, ...doc.data() } as FamilyMember);
        });
        
        // Nếu đã kết nối Firebase, lấy dữ liệu thực tế (dù rỗng). Chỉ dùng initialMembers khi chưa kết nối.
        setMembers(membersData);
      } catch (error) {
        console.error("Error fetching members:", error);
        setMembers([]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchMembers();

    // 1.5 Fetch Custom Events
    const fetchEvents = async () => {
      try {
        if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) return;
        const querySnapshot = await getDocs(collection(db, 'events'));
        const eventsData: CustomEvent[] = [];
        querySnapshot.forEach((doc) => {
          eventsData.push({ id: doc.id, ...doc.data() } as CustomEvent);
        });
        setCustomEvents(eventsData);
      } catch (error) {
        console.error("Error fetching events:", error);
      }
    };
    fetchEvents();

    // 2. Register Service Worker & Request Notification Permission (Phần 3)
    const setupNotifications = async () => {
      if ('serviceWorker' in navigator && 'PushManager' in window) {
        try {
          // Đăng ký Service Worker
          const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
          console.log('Service Worker đăng ký thành công:', registration);

          // Xin quyền thông báo
          const permission = await Notification.requestPermission();
          if (permission === 'granted') {
            console.log('Đã cấp quyền thông báo!');
            
            // Khởi tạo messaging và lấy token
            const messaging = await getFirebaseMessaging();
            if (messaging) {
              try {
                // ⚠️ THAY THẾ BẰNG VAPID KEY CỦA BẠN (Lấy từ Firebase Console -> Cloud Messaging -> Web configuration)
                const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || 'BKQlkQLiAcYiwzcj86vpSoT3BN31EKI7mp5AoGDRr_NLq5D3DXL8f2wkE0un9VnH17s4GFcpIdsiQxhIyy9w2z8';
                
                if (vapidKey) {
                  const currentToken = await getToken(messaging, { 
                    vapidKey,
                    serviceWorkerRegistration: registration 
                  });
                  
                  if (currentToken) {
                    console.log('FCM Device Token:', currentToken);
                    
                    // --- MÔ PHỎNG LƯU TOKEN VÀO DATABASE ---
                    const mockUserId = 'user_123_mock'; // Giả lập ID của người dùng đang đăng nhập
                    
                    const saveTokenToDatabase = async (userId: string, token: string) => {
                      console.log(`[MOCK API] Đang lưu FCM Token cho user: ${userId}...`);
                      return new Promise((resolve) => {
                        setTimeout(() => {
                          console.log(`[MOCK API] Đã lưu thành công token: ${token.substring(0, 20)}...`);
                          resolve(true);
                        }, 1000);
                      });
                    };

                    await saveTokenToDatabase(mockUserId, currentToken);
                    // ---------------------------------------
                  } else {
                    console.log('Không thể lấy được token. Vui lòng kiểm tra lại quyền.');
                  }
                }
              } catch (err) {
                console.error('Lỗi khi lấy FCM token:', err);
              }
            }
          } else {
            console.log('Người dùng từ chối cấp quyền thông báo.');
          }
        } catch (error) {
          console.error('Lỗi khi thiết lập thông báo:', error);
        }
      }
    };
    
    setupNotifications();
  }, []);

  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const currentYear = new Date().getFullYear();

  const currentMonthEvents = useMemo(() => {
    const events: any[] = [];

    // 1. Lấy sinh nhật
    members.forEach(member => {
      if (member.dateOfBirth) {
        const [y, m, d] = member.dateOfBirth.split('-');
        if (parseInt(m) === selectedMonth) {
          events.push({
            id: `dob-${member.id}`,
            title: `Sinh nhật ${member.fullName}`,
            date: `${d}/${m}`,
            day: parseInt(d),
            type: 'birthday',
            year: parseInt(y),
            isCustom: false
          });
        }
      }
    // 2. Lấy ngày giỗ (Ngày nhập vào là Âm Lịch)
      if (member.status === 'deceased' && member.dateOfDeath) {
        const [y, m, d] = member.dateOfDeath.split('-');
        
        try {
          const lunarYear = parseInt(y);
          const lunarMonth = parseInt(m);
          const lunarDay = parseInt(d);
          
          // Lấy ngày dương lịch tương ứng của ngày giỗ âm lịch trong năm nay
          const currentYearLunar = Lunar.fromYmd(currentYear, lunarMonth, lunarDay);
          const currentYearSolar = currentYearLunar.getSolar();
          
          if (currentYearSolar.getMonth() === selectedMonth) {
            events.push({
              id: `dod-${member.id}`,
              title: `Ngày giỗ ${member.fullName}`,
              date: `${currentYearSolar.getDay()}/${currentYearSolar.getMonth()}`,
              day: currentYearSolar.getDay(),
              type: 'death_anniversary',
              year: lunarYear,
              isCustom: false,
              lunarDate: `${lunarDay}/${lunarMonth} Âm lịch`
            });
          }
        } catch (e) {
          console.error("Lỗi tính ngày giỗ:", e);
        }
      }
    });

    // 3. Lấy sự kiện tuỳ chỉnh
    customEvents.forEach(event => {
      const [y, m, d] = event.date.split('-');
      const eventMonth = parseInt(m);
      const eventYear = parseInt(y);
      
      if (eventMonth === selectedMonth) {
        if (!event.isRecurring && eventYear !== currentYear) {
          return;
        }
        
        events.push({
          id: event.id,
          title: event.title,
          date: `${d}/${m}`,
          day: parseInt(d),
          type: 'custom',
          year: eventYear,
          isCustom: true,
          isRecurring: event.isRecurring
        });
      }
    });

    return events.sort((a, b) => a.day - b.day);
  }, [selectedMonth, customEvents, currentYear, members]);

  const handleAddEvent = async () => {
    if (!newEvent.title || !newEvent.date) return;
    
    const eventData = {
      title: newEvent.title,
      date: newEvent.date,
      isRecurring: newEvent.isRecurring
    };
    
    try {
      if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
        const event: CustomEvent = {
          id: Date.now().toString(),
          ...eventData
        };
        setCustomEvents([...customEvents, event]);
      } else {
        const docRef = await addDoc(collection(db, 'events'), eventData);
        const event: CustomEvent = {
          id: docRef.id,
          ...eventData
        };
        setCustomEvents([...customEvents, event]);
      }
      
      setNewEvent({ title: '', date: '', isRecurring: true });
      setIsModalOpen(false);
      
      const month = parseInt(eventData.date.split('-')[1]);
      setSelectedMonth(month);
    } catch (error) {
      console.error("Error adding event:", error);
      alert("Lỗi khi thêm sự kiện.");
    }
  };

  const handleDeleteEvent = async (id: string) => {
    try {
      if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
        await deleteDoc(doc(db, 'events', id));
      }
      setCustomEvents(customEvents.filter(event => event.id !== id));
    } catch (error) {
      console.error("Error deleting event:", error);
      alert("Lỗi khi xóa sự kiện.");
    }
  };

  const resetForm = () => {
    setNewMember({
      fullName: '', gender: 'male', avatar: '', dateOfBirth: '', address: '', phone: '', status: 'alive', dateOfDeath: '', fatherId: '', motherId: '', spouseIds: [],
      isInLaw: false, birthOrder: '', occupation: ''
    });
    setBirthDay(''); setBirthMonth(''); setBirthYear('');
    setDeathDay(''); setDeathMonth(''); setDeathYear('');
    setEditingMemberId(null);
  };

  const handleAddOrUpdateMember = async () => {
    const formattedBirthDate = birthYear && birthMonth && birthDay
      ? `${birthYear}-${birthMonth.padStart(2, '0')}-${birthDay.padStart(2, '0')}`
      : newMember.dateOfBirth;

    if (!newMember.fullName || !formattedBirthDate) return;

    const formattedDeathDate = newMember.status === 'deceased' && deathYear && deathMonth && deathDay
      ? `${deathYear}-${deathMonth.padStart(2, '0')}-${deathDay.padStart(2, '0')}`
      : undefined;

    const memberData = {
      fullName: newMember.fullName,
      gender: newMember.gender || 'male',
      avatar: newMember.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(newMember.fullName || 'U')}&background=random`,
      dateOfBirth: formattedBirthDate,
      address: newMember.address || '',
      phone: newMember.phone || '',
      status: newMember.status as MemberStatus,
      dateOfDeath: formattedDeathDate || null,
      fatherId: newMember.fatherId || null,
      motherId: newMember.motherId || null,
      spouseIds: newMember.spouseIds || [],
      isInLaw: newMember.isInLaw || false,
      birthOrder: newMember.birthOrder || '',
      occupation: newMember.occupation || ''
    };

    try {
      if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
        if (editingMemberId) {
          setMembers(members.map(m => m.id === editingMemberId ? { id: editingMemberId, ...memberData } as FamilyMember : m));
        } else {
          setMembers([...members, { id: Date.now().toString(), ...memberData } as FamilyMember]);
        }
      } else {
        if (editingMemberId) {
          await updateDoc(doc(db, 'members', editingMemberId), memberData);
          setMembers(members.map(m => m.id === editingMemberId ? { id: editingMemberId, ...memberData } as FamilyMember : m));
        } else {
          const docRef = await addDoc(collection(db, 'members'), memberData);
          setMembers([...members, { id: docRef.id, ...memberData } as FamilyMember]);
        }
      }
      setIsAddMemberModalOpen(false);
      resetForm();
    } catch (error) {
      console.error("Error saving member:", error);
      alert("Lỗi khi lưu thành viên.");
    }
  };

  const handleDeleteMember = async (id: string) => {
    try {
      if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
        await deleteDoc(doc(db, 'members', id));
      }
      setMembers(members.filter(m => m.id !== id));
      setSelectedMember(null);
      setShowDeleteConfirm(false);
    } catch (error) {
      console.error("Error deleting member:", error);
      alert("Lỗi khi xóa thành viên.");
    }
  };

  const handleEditClick = (member: FamilyMember) => {
    setEditingMemberId(member.id);
    setNewMember(member);
    if (member.dateOfBirth) {
      const [y, m, d] = member.dateOfBirth.split('-');
      setBirthYear(y); setBirthMonth(m); setBirthDay(d);
    }
    if (member.dateOfDeath) {
      const [y, m, d] = member.dateOfDeath.split('-');
      setDeathYear(y); setDeathMonth(m); setDeathDay(d);
    } else {
      setDeathYear(''); setDeathMonth(''); setDeathDay('');
    }
    setSelectedMember(null);
    setIsAddMemberModalOpen(true);
  };

  const handleAddRelative = (member: FamilyMember, type: 'child' | 'spouse' | 'parent') => {
    setQuickAddType(type === 'child' ? 'children' : type);
    setIsQuickAddModalOpen(true);
  };

  const handleQuickAddSave = async (data: any) => {
    if (!selectedMember) return;
    
    try {
      if (data.type === 'spouse') {
        const spouseData = {
          fullName: data.fullName,
          gender: data.gender,
          dateOfBirth: data.birthYear ? `${data.birthYear}-01-01` : '',
          status: 'alive',
          spouseIds: [selectedMember.id],
          avatar: '',
          address: '',
          phone: '',
          fatherId: '',
          motherId: ''
        };
        
        let newSpouseId = '';
        if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
          const docRef = await addDoc(collection(db, 'members'), spouseData);
          newSpouseId = docRef.id;
        } else {
          newSpouseId = `temp-${Date.now()}`;
        }
        
        const newSpouse = { id: newSpouseId, ...spouseData } as FamilyMember;
        const updatedMembers = [...members, newSpouse];
        
        // Update current member's spouseIds
        const updatedCurrentMember = {
          ...selectedMember,
          spouseIds: [...(selectedMember.spouseIds || []), newSpouseId]
        };
        
        const finalMembers = updatedMembers.map(m => m.id === selectedMember.id ? updatedCurrentMember : m);
        
        if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
          await updateDoc(doc(db, 'members', selectedMember.id), {
            spouseIds: updatedCurrentMember.spouseIds
          });
        }
        
        setMembers(finalMembers);
        setSelectedMember(updatedCurrentMember);
      } else if (data.type === 'children') {
        const newChildren: FamilyMember[] = [];
        for (const child of data.children) {
          const childData = {
            fullName: child.fullName,
            gender: child.gender,
            dateOfBirth: child.birthYear ? `${child.birthYear}-01-01` : '',
            status: 'alive',
            fatherId: selectedMember.gender === 'male' ? selectedMember.id : data.otherParentId,
            motherId: selectedMember.gender === 'female' ? selectedMember.id : data.otherParentId,
            spouseIds: [],
            avatar: '',
            address: '',
            phone: ''
          };
          
          let newChildId = '';
          if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
            const docRef = await addDoc(collection(db, 'members'), childData);
            newChildId = docRef.id;
          } else {
            newChildId = `temp-child-${Date.now()}-${Math.random()}`;
          }
          newChildren.push({ id: newChildId, ...childData } as FamilyMember);
        }
        setMembers([...members, ...newChildren]);
      } else if (data.type === 'link') {
        // Link existing member logic
        const targetId = data.memberId;
        const targetMember = members.find(m => m.id === targetId);
        if (!targetMember) return;

        let updatedMembers = [...members];
        let updatedSelected = { ...selectedMember };

        if (data.relType === 'child_of') {
          if (targetMember.gender === 'male') updatedSelected.fatherId = targetId;
          else updatedSelected.motherId = targetId;
        } else if (data.relType === 'parent_of') {
          updatedMembers = updatedMembers.map(m => {
            if (m.id === targetId) {
              return {
                ...m,
                fatherId: selectedMember.gender === 'male' ? selectedMember.id : m.fatherId,
                motherId: selectedMember.gender === 'female' ? selectedMember.id : m.motherId
              };
            }
            return m;
          });
        } else if (data.relType === 'spouse_of') {
          updatedSelected.spouseIds = [...(updatedSelected.spouseIds || []), targetId];
          updatedMembers = updatedMembers.map(m => {
            if (m.id === targetId) {
              return { ...m, spouseIds: [...(m.spouseIds || []), selectedMember.id] };
            }
            return m;
          });
        }

        if (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
          await updateDoc(doc(db, 'members', selectedMember.id), updatedSelected as any);
          if (data.relType === 'parent_of' || data.relType === 'spouse_of') {
            const targetUpdate = updatedMembers.find(m => m.id === targetId);
            if (targetUpdate) {
              await updateDoc(doc(db, 'members', targetId), targetUpdate as any);
            }
          }
        }

        setMembers(updatedMembers.map(m => m.id === selectedMember.id ? updatedSelected : m));
        setSelectedMember(updatedSelected);
      }
      
      setIsQuickAddModalOpen(false);
    } catch (error) {
      console.error("Error in quick add:", error);
      alert("Lỗi khi thêm nhanh.");
    }
  };

  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      const imageDataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = (ev) => resolve(ev.target?.result as string);
        reader.readAsDataURL(file);
      });
      setImageSrc(imageDataUrl);
      setIsCropModalOpen(true);
    }
    e.target.value = '';
  };

  const onCropComplete = (croppedArea: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  };

  const handleCropConfirm = async () => {
    if (!imageSrc || !croppedAreaPixels) return;
    
    try {
      setIsCompressing(true);
      const croppedImageBlob = await getCroppedImg(imageSrc, croppedAreaPixels);
      if (!croppedImageBlob) throw new Error('Failed to crop image');
      
      // Compress
      const options = {
        maxSizeMB: 0.2, // 200KB
        maxWidthOrHeight: 800,
        useWebWorker: true
      };
      const compressedFile = await imageCompression(croppedImageBlob as File, options);
      
      // Convert to base64
      const base64data = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(compressedFile);
      });
      
      setNewMember({...newMember, avatar: base64data});
      setIsCropModalOpen(false);
      setImageSrc(null);
    } catch (e) {
      console.error("Error cropping/compressing image:", e);
      alert("Có lỗi xảy ra khi xử lý ảnh.");
    } finally {
      setIsCompressing(false);
    }
  };

  const getSolarDateString = (lunarDateString: string) => {
    if (!lunarDateString) return '';
    try {
      const [y, m, d] = lunarDateString.split('-');
      const lunar = Lunar.fromYmd(parseInt(y), parseInt(m), parseInt(d));
      const solar = lunar.getSolar();
      return `${solar.getDay()}/${solar.getMonth()}/${solar.getYear()}`;
    } catch (e) {
      return lunarDateString;
    }
  };

  if (!isMounted) return null;

  return (
    <div className="flex flex-col h-[100dvh] max-w-md mx-auto bg-white shadow-xl overflow-hidden relative">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 px-4 py-4 sticky top-0 z-10 flex-shrink-0 flex justify-between items-center">
        <h1 className="text-xl font-semibold text-gray-800">
          {activeTab === 'events' ? 'Sự kiện gia đình' : 'Cây gia phả'}
        </h1>
        {activeTab === 'genealogy' && (
          <button 
            onClick={() => setIsAddMemberModalOpen(true)}
            className="text-indigo-600 bg-indigo-50 p-2 rounded-full hover:bg-indigo-100 transition-colors"
          >
            <UserPlus size={20} />
          </button>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto bg-gray-50 relative">
        <AnimatePresence mode="wait">
          {activeTab === 'events' ? (
            <motion.div
              key="events"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col min-h-full relative"
            >
              {/* Month Selector */}
              <div className="bg-white border-b border-gray-100 py-3 sticky top-0 z-10">
                <div className="flex overflow-x-auto hide-scrollbar gap-2 px-4 snap-x">
                  {months.map(m => (
                    <button 
                      key={m} 
                      onClick={() => setSelectedMonth(m)} 
                      className={`snap-center whitespace-nowrap px-5 py-2 rounded-full text-sm font-medium transition-all ${
                        selectedMonth === m 
                          ? 'bg-indigo-600 text-white shadow-md scale-105' 
                          : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      Tháng {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* Events List */}
              <div className="p-4 space-y-4 pb-24">
                {currentMonthEvents.length > 0 ? (
                  currentMonthEvents.map(event => (
                    <EventCard 
                      key={event.id} 
                      {...event} 
                      onDelete={event.isCustom ? () => handleDeleteEvent(event.id) : undefined}
                    />
                  ))
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    <CalendarDays size={48} className="mx-auto text-gray-300 mb-3" />
                    <p>Không có sự kiện nào trong Tháng {selectedMonth}</p>
                  </div>
                )}
              </div>

              {/* Floating Action Button */}
              <button 
                onClick={() => setIsModalOpen(true)}
                className="absolute bottom-6 right-6 w-14 h-14 bg-indigo-600 text-white rounded-full shadow-lg flex items-center justify-center hover:bg-indigo-700 hover:scale-105 transition-all active:scale-95 z-20"
              >
                <Plus size={28} />
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="genealogy"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="p-4 pb-24"
            >
              <div className="w-full">
                {isLoading ? (
                  <div className="flex justify-center items-center h-40 text-gray-500">Đang tải dữ liệu...</div>
                ) : (
                  <FamilyTreeGraph members={members} onNodeClick={setSelectedMember} />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Bottom Navigation */}
      <nav className="bg-white border-t border-gray-200 pb-[env(safe-area-inset-bottom)] flex-shrink-0 z-30 relative">
        <div className="flex justify-around items-center h-16">
          <button
            onClick={() => setActiveTab('events')}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${
              activeTab === 'events' ? 'text-indigo-600' : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            <Calendar size={24} strokeWidth={activeTab === 'events' ? 2.5 : 2} />
            <span className="text-[10px] font-medium">Sự kiện</span>
          </button>
          <button
            onClick={() => setActiveTab('genealogy')}
            className={`flex flex-col items-center justify-center w-full h-full space-y-1 ${
              activeTab === 'genealogy' ? 'text-indigo-600' : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            <Users size={24} strokeWidth={activeTab === 'genealogy' ? 2.5 : 2} />
            <span className="text-[10px] font-medium">Gia phả</span>
          </button>
        </div>
      </nav>

      {/* Add Event Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl"
            >
              <div className="flex justify-between items-center mb-5">
                <h3 className="text-lg font-semibold text-gray-800">Thêm sự kiện mới</h3>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-full p-1 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Tên sự kiện</label>
                  <input 
                    type="text" 
                    placeholder="VD: Họp mặt gia đình"
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                    value={newEvent.title} 
                    onChange={e => setNewEvent({...newEvent, title: e.target.value})} 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Ngày diễn ra</label>
                  <input 
                    type="date" 
                    className="w-full border border-gray-300 rounded-xl px-4 py-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                    value={newEvent.date} 
                    onChange={e => setNewEvent({...newEvent, date: e.target.value})} 
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">Loại sự kiện</label>
                  <div className="flex space-x-3">
                    <button
                      type="button"
                      onClick={() => setNewEvent({...newEvent, isRecurring: true})}
                      className={`flex-1 py-2 px-3 rounded-xl text-sm font-medium border transition-all ${
                        newEvent.isRecurring 
                          ? 'bg-indigo-50 border-indigo-200 text-indigo-700' 
                          : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      Mặc định (Hàng năm)
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewEvent({...newEvent, isRecurring: false})}
                      className={`flex-1 py-2 px-3 rounded-xl text-sm font-medium border transition-all ${
                        !newEvent.isRecurring 
                          ? 'bg-indigo-50 border-indigo-200 text-indigo-700' 
                          : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      Tạm thời (1 lần)
                    </button>
                  </div>
                </div>

                <button 
                  onClick={handleAddEvent} 
                  disabled={!newEvent.title || !newEvent.date}
                  className="w-full bg-indigo-600 text-white rounded-xl py-3 font-medium mt-4 hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Lưu sự kiện
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Member Details Modal */}
      <MemberDetailModal 
        member={selectedMember} 
        allMembers={members} 
        onClose={() => { setSelectedMember(null); setShowDeleteConfirm(false); }} 
        onEdit={handleEditClick}
        onDelete={handleDeleteMember}
        onAddRelative={handleAddRelative}
      />

      {isQuickAddModalOpen && selectedMember && (
        <QuickAddModal 
          type={quickAddType}
          member={selectedMember}
          allMembers={members}
          onClose={() => setIsQuickAddModalOpen(false)}
          onSave={handleQuickAddSave}
        />
      )}

      {/* Add Member Modal */}
      <AnimatePresence>
        {isAddMemberModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 20 }}
              className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl max-h-[95vh] overflow-hidden flex flex-col"
            >
              {/* Header */}
              <div className="flex justify-between items-center p-4 border-b border-stone-100 sticky top-0 bg-white z-10">
                <h3 className="text-lg font-serif font-bold text-stone-800">
                  {editingMemberId ? 'Cập nhật thành viên' : 'Thêm thành viên mới'}
                </h3>
                <button 
                  onClick={() => { setIsAddMemberModalOpen(false); resetForm(); }}
                  className="text-stone-400 hover:text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-full p-1.5 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
                {/* SECTION: THÔNG TIN CHUNG */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2 pb-1.5 border-b border-stone-100">
                    <User className="w-4 h-4 text-amber-600" />
                    <h4 className="font-serif font-bold text-stone-800 text-sm">Thông tin chung</h4>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-stone-700 mb-1.5">Họ và Tên <span className="text-rose-500">*</span></label>
                      <input 
                        type="text" 
                        placeholder="Nhập họ và tên..."
                        className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                        value={newMember.fullName || ''} 
                        onChange={e => setNewMember({...newMember, fullName: e.target.value})} 
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1.5">Giới tính <span className="text-rose-500">*</span></label>
                      <div className="flex items-center gap-3">
                        <select 
                          className="flex-1 border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all bg-white"
                          value={newMember.gender || 'male'} 
                          onChange={e => setNewMember({...newMember, gender: e.target.value as any})}
                        >
                          <option value="male">Nam</option>
                          <option value="female">Nữ</option>
                          <option value="other">Khác</option>
                        </select>
                        <label className="flex items-center gap-1.5 cursor-pointer group">
                          <input 
                            type="checkbox" 
                            className="w-4 h-4 rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                            checked={!!newMember.isInLaw}
                            onChange={e => setNewMember({...newMember, isInLaw: e.target.checked})}
                          />
                          <span className="text-[11px] text-stone-600 group-hover:text-stone-900 transition-colors">Con Dâu/Rể</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1.5">Thứ tự sinh</label>
                      <input 
                        type="text" 
                        placeholder="Ví dụ: 1, 2..."
                        className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                        value={newMember.birthOrder || ''} 
                        onChange={e => setNewMember({...newMember, birthOrder: e.target.value})} 
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-stone-700 mb-1.5">Ảnh đại diện</label>
                      <div className="bg-stone-50 rounded-xl p-3 border border-stone-100 flex items-center gap-4">
                        <div className="relative w-14 h-14 rounded-full overflow-hidden border-2 border-white shadow-sm bg-sky-500 flex items-center justify-center shrink-0">
                          {newMember.avatar ? (
                            <Image src={newMember.avatar} alt="Avatar" fill className="object-cover" />
                          ) : (
                            <span className="text-white text-lg font-bold">?</span>
                          )}
                        </div>
                        <div className="space-y-1">
                          <button 
                            onClick={() => document.getElementById('avatar-upload')?.click()}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-700 rounded-lg border border-amber-200 hover:bg-amber-100 transition-colors text-xs font-bold"
                          >
                            <Camera size={14} /> Chọn ảnh
                          </button>
                          <p className="text-[9px] text-stone-400">Hỗ trợ PNG, JPG tối đa 2MB.</p>
                        </div>
                        <input 
                          id="avatar-upload" 
                          type="file" 
                          accept="image/*" 
                          className="hidden" 
                          onChange={onFileChange} 
                        />
                      </div>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-stone-700 mb-1.5">Ngày sinh dương lịch</label>
                      <div className="grid grid-cols-3 gap-2">
                        <input 
                          type="text" placeholder="Ngày" 
                          className="border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                          value={birthDay} onChange={e => setBirthDay(e.target.value)}
                        />
                        <input 
                          type="text" placeholder="Tháng" 
                          className="border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                          value={birthMonth} onChange={e => setBirthMonth(e.target.value)}
                        />
                        <input 
                          type="text" placeholder="Năm" 
                          className="border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                          value={birthYear} onChange={e => setBirthYear(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="md:col-span-2">
                      <label className="flex items-center gap-2.5 p-3 bg-stone-50 rounded-xl border border-stone-100 cursor-pointer group">
                        <input 
                          type="checkbox" 
                          className="w-4 h-4 rounded border-stone-300 text-stone-600 focus:ring-stone-500"
                          checked={newMember.status === 'deceased'}
                          onChange={e => setNewMember({...newMember, status: e.target.checked ? 'deceased' : 'alive'})}
                        />
                        <span className="text-xs font-bold text-stone-700 group-hover:text-stone-900 transition-colors">Đã qua đời</span>
                      </label>
                    </div>

                    {newMember.status === 'deceased' && (
                      <div className="md:col-span-2 animate-in slide-in-from-top-2 duration-200">
                        <label className="block text-xs font-bold text-stone-700 mb-1.5">Ngày mất (Âm lịch)</label>
                        <div className="grid grid-cols-3 gap-2">
                          <input 
                            type="text" placeholder="Ngày" 
                            className="border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-rose-500 outline-none transition-all"
                            value={deathDay} onChange={e => setDeathDay(e.target.value)}
                          />
                          <input 
                            type="text" placeholder="Tháng" 
                            className="border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-rose-500 outline-none transition-all"
                            value={deathMonth} onChange={e => setDeathMonth(e.target.value)}
                          />
                          <input 
                            type="text" placeholder="Năm" 
                            className="border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-rose-500 outline-none transition-all"
                            value={deathYear} onChange={e => setDeathYear(e.target.value)}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </section>

                {/* SECTION: THÔNG TIN RIÊNG TƯ */}
                <section className="space-y-4 pt-4 border-t border-stone-100">
                  <div className="flex items-center justify-between pb-1.5 border-b border-stone-100">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-amber-600" />
                      <h4 className="font-serif font-bold text-stone-800 text-sm">Thông tin riêng tư</h4>
                    </div>
                    <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 text-[9px] font-bold rounded uppercase tracking-wider">Chỉ Admin</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1.5 flex items-center gap-1.5">
                        <Phone size={12} className="text-stone-400" /> Số điện thoại
                      </label>
                      <input 
                        type="tel" 
                        placeholder="0912345678"
                        className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                        value={newMember.phone || ''} 
                        onChange={e => setNewMember({...newMember, phone: e.target.value})} 
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1.5 flex items-center gap-1.5">
                        <Briefcase size={12} className="text-stone-400" /> Nghề nghiệp
                      </label>
                      <input 
                        type="text" 
                        placeholder="Kỹ sư, Bác sĩ..."
                        className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                        value={newMember.occupation || ''} 
                        onChange={e => setNewMember({...newMember, occupation: e.target.value})} 
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-stone-700 mb-1.5 flex items-center gap-1.5">
                        <MapPin size={12} className="text-stone-400" /> Nơi ở hiện tại
                      </label>
                      <input 
                        type="text" 
                        placeholder="Địa chỉ cư trú..."
                        className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all"
                        value={newMember.address || ''} 
                        onChange={e => setNewMember({...newMember, address: e.target.value})} 
                      />
                    </div>
                  </div>
                </section>

                {/* SECTION: QUAN HỆ */}
                <section className="space-y-4 pt-4 border-t border-stone-100">
                  <div className="flex items-center gap-2 pb-1.5 border-b border-stone-100">
                    <Users className="w-4 h-4 text-amber-600" />
                    <h4 className="font-serif font-bold text-stone-800 text-sm">Liên kết quan hệ</h4>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1.5">Cha</label>
                      <select 
                        className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all bg-white"
                        value={newMember.fatherId || ''} 
                        onChange={e => setNewMember({...newMember, fatherId: e.target.value})}
                      >
                        <option value="">-- Trống --</option>
                        {members.filter(m => m.id !== editingMemberId && m.gender !== 'female').map(m => (
                          <option key={m.id} value={m.id}>{m.fullName}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1.5">Mẹ</label>
                      <select 
                        className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all bg-white"
                        value={newMember.motherId || ''} 
                        onChange={e => setNewMember({...newMember, motherId: e.target.value})}
                      >
                        <option value="">-- Trống --</option>
                        {members.filter(m => m.id !== editingMemberId && m.gender !== 'male').map(m => (
                          <option key={m.id} value={m.id}>{m.fullName}</option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-stone-700 mb-1.5">Vợ/Chồng</label>
                      <select 
                        className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all bg-white"
                        value={(newMember.spouseIds && newMember.spouseIds.length > 0) ? newMember.spouseIds[0] : ''} 
                        onChange={e => setNewMember({...newMember, spouseIds: e.target.value ? [e.target.value] : []})}
                      >
                        <option value="">-- Không có --</option>
                        {members.filter(m => m.id !== editingMemberId).map(m => (
                          <option key={m.id} value={m.id}>{m.fullName}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </section>
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-stone-100 flex gap-3 bg-stone-50/50">
                <button 
                  onClick={() => { setIsAddMemberModalOpen(false); resetForm(); }}
                  className="flex-1 py-2.5 border border-stone-200 rounded-lg font-bold text-stone-500 hover:bg-white transition-all text-sm"
                >
                  Hủy
                </button>
                <button 
                  onClick={handleAddOrUpdateMember} 
                  className="flex-[2] bg-amber-600 text-white rounded-lg py-2.5 font-bold shadow-lg shadow-amber-600/20 hover:bg-amber-700 transition-all active:scale-[0.98] text-sm"
                >
                  {editingMemberId ? 'Cập nhật' : 'Lưu thành viên'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Crop Modal */}
      <AnimatePresence>
        {isCropModalOpen && imageSrc && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black z-[60] flex flex-col"
          >
            <div className="relative flex-1">
              <Cropper
                image={imageSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                onCropChange={setCrop}
                onCropComplete={onCropComplete}
                onZoomChange={setZoom}
              />
            </div>
            <div className="p-4 bg-black flex justify-between items-center pb-[max(env(safe-area-inset-bottom),1rem)]">
              <button 
                onClick={() => {
                  setIsCropModalOpen(false);
                  setImageSrc(null);
                }} 
                className="text-white px-4 py-2 text-sm font-medium"
              >
                Hủy
              </button>
              <button 
                onClick={handleCropConfirm} 
                disabled={isCompressing}
                className="bg-amber-600 text-white px-6 py-2 rounded-full text-sm font-bold disabled:opacity-50 flex items-center"
              >
                {isCompressing ? 'Đang xử lý...' : 'Xong'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function EventCard({ 
  title, 
  date, 
  day, 
  type, 
  year, 
  isRecurring,
  lunarDate,
  onDelete 
}: { 
  title: string, 
  date: string, 
  day: number, 
  type: string, 
  year: number,
  isRecurring?: boolean,
  lunarDate?: string,
  onDelete?: () => void 
}) {
  const currentYear = new Date().getFullYear();
  const diff = currentYear - year;
  
  let subtitle = '';
  let Icon = CalendarDays;
  let colorClass = 'text-indigo-600 bg-indigo-50';
  
  if (type === 'birthday') {
    subtitle = `Kỷ niệm ${diff} năm sinh`;
    Icon = Cake;
    colorClass = 'text-emerald-600 bg-emerald-50';
  } else if (type === 'death_anniversary') {
    subtitle = `Tưởng nhớ ${diff} năm ngày mất`;
    Icon = Flame;
    colorClass = 'text-rose-600 bg-rose-50';
  } else if (type === 'custom') {
    subtitle = isRecurring ? 'Sự kiện định kỳ hàng năm' : `Sự kiện tạm thời (Năm ${year})`;
    Icon = CalendarDays;
    colorClass = 'text-amber-600 bg-amber-50';
  }

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex items-center space-x-4 relative group">
      <div className={`rounded-xl p-3 text-center min-w-[64px] flex flex-col justify-center items-center ${colorClass}`}>
        <div className="text-[10px] font-bold uppercase opacity-80 mb-0.5">Ngày</div>
        <div className="text-2xl font-black leading-none">{day}</div>
      </div>
      <div className="flex-1 min-w-0 pr-8">
        <h3 className="font-bold text-gray-800 text-base truncate">{title}</h3>
        <div className="flex items-center text-sm text-gray-500 mt-1">
          <Icon size={14} className="mr-1.5 opacity-70" />
          <span>{date}/{isRecurring === false ? year : currentYear}</span>
        </div>
        <p className="text-xs text-gray-400 mt-1.5 font-medium">
          {subtitle}
          {lunarDate && <span className="ml-2 text-rose-500">({lunarDate})</span>}
        </p>
      </div>
      
      {onDelete && (
        <button 
          onClick={onDelete}
          className="absolute right-4 top-1/2 -translate-y-1/2 p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
          title="Xóa sự kiện"
        >
          <Trash2 size={18} />
        </button>
      )}
    </div>
  );
}
