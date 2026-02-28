'use client';

import React, { useState, useMemo } from 'react';
import { FamilyMember } from '@/lib/data';
import { X, Plus, Trash2, Search, User } from 'lucide-react';

type ModalType = 'parent' | 'children' | 'spouse';

interface QuickAddModalProps {
  type: ModalType;
  member: FamilyMember;
  allMembers: FamilyMember[];
  onClose: () => void;
  onSave: (data: any) => void;
}

export default function QuickAddModal({ type, member, allMembers, onClose, onSave }: QuickAddModalProps) {
  // --- STATE FOR PARENT/RELATIVE ---
  const [relType, setRelType] = useState('child_of'); // This person is child of...
  const [relDetail, setRelDetail] = useState('blood');
  const [searchQuery, setSearchQuery] = useState('');

  // --- STATE FOR CHILDREN ---
  const [otherParentId, setOtherParentId] = useState('');
  const [childrenList, setChildrenList] = useState([{ id: 1, fullName: '', gender: 'male' as const, birthYear: '' }]);

  // --- STATE FOR SPOUSE ---
  const [spouseName, setSpouseName] = useState('');
  const [spouseBirthYear, setSpouseBirthYear] = useState('');

  const filteredMembers = useMemo(() => {
    if (!searchQuery.trim()) return allMembers.slice(0, 6);
    return allMembers.filter(m => 
      m.fullName.toLowerCase().includes(searchQuery.toLowerCase()) && m.id !== member.id
    ).slice(0, 10);
  }, [allMembers, searchQuery, member.id]);

  const handleAddChildRow = () => {
    setChildrenList([...childrenList, { id: Date.now(), fullName: '', gender: 'male', birthYear: '' }]);
  };

  const handleRemoveChildRow = (id: number) => {
    if (childrenList.length > 1) {
      setChildrenList(childrenList.filter(c => c.id !== id));
    }
  };

  const handleSave = () => {
    if (type === 'spouse') {
      onSave({
        type: 'spouse',
        fullName: spouseName,
        birthYear: spouseBirthYear,
        gender: member.gender === 'male' ? 'female' : 'male'
      });
    } else if (type === 'children') {
      onSave({
        type: 'children',
        otherParentId,
        children: childrenList.filter(c => c.fullName.trim() !== '')
      });
    } else if (type === 'parent') {
      // For simplicity in this demo, we'll just handle the search selection in the UI
    }
  };

  const spouses = useMemo(() => {
    return allMembers.filter(m => member.spouseIds?.includes(m.id) || m.spouseIds?.includes(member.id));
  }, [allMembers, member]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={onClose}></div>
      
      <div className={`relative bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col border border-stone-200 animate-in fade-in zoom-in duration-200`}>
        
        {/* HEADER */}
        <div className="p-3 border-b border-stone-100 flex justify-between items-center">
          <h3 className="font-bold text-stone-800 text-sm">
            {type === 'parent' && 'Thêm Quan Hệ'}
            {type === 'children' && 'Thêm Nhanh Nhiều Con'}
            {type === 'spouse' && 'Thêm Nhanh Vợ/Chồng'}
          </h3>
          <button onClick={onClose} className="text-stone-400 hover:text-stone-600 p-1">
            <X size={18} />
          </button>
        </div>

        <div className="p-4 overflow-y-auto max-h-[70vh] space-y-3 custom-scrollbar">
          
          {/* TYPE: PARENT / GENERAL RELATIONSHIP */}
          {type === 'parent' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Loại quan hệ</label>
                <select 
                  className="w-full border border-stone-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 outline-none bg-white"
                  value={relType}
                  onChange={e => setRelType(e.target.value)}
                >
                  <option value="child_of">Người này là Con của...</option>
                  <option value="parent_of">Người này là Cha/Mẹ của...</option>
                  <option value="spouse_of">Người này là Vợ/Chồng của...</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Chi tiết</label>
                <select 
                  className="w-full border border-stone-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 outline-none bg-white"
                  value={relDetail}
                  onChange={e => setRelDetail(e.target.value)}
                >
                  <option value="blood">Con ruột</option>
                  <option value="adopted">Con nuôi</option>
                  <option value="step">Con riêng</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Tìm người thân</label>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400" />
                  <input 
                    type="text" 
                    placeholder="Nhập tên..."
                    className="w-full border border-stone-200 rounded-lg pl-8 pr-3 py-2 text-xs focus:ring-2 focus:ring-amber-500 outline-none"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="border border-stone-200 rounded-lg overflow-hidden">
                <div className="bg-stone-50 px-2 py-1 text-[9px] font-bold text-stone-500 uppercase border-b border-stone-200">Gợi ý</div>
                <div className="max-h-40 overflow-y-auto">
                  {filteredMembers.map(m => (
                    <button 
                      key={m.id}
                      onClick={() => onSave({ type: 'link', memberId: m.id, relType, relDetail })}
                      className="w-full flex items-center gap-2 p-2 hover:bg-amber-50 transition-colors border-b border-stone-100 last:border-0"
                    >
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-[9px] shrink-0 ${m.gender === 'male' ? 'bg-sky-500' : 'bg-rose-500'}`}>
                        {m.avatar ? <img src={m.avatar} alt={m.fullName} className="w-full h-full object-cover rounded-full" /> : <User size={12} />}
                      </div>
                      <div className="text-left">
                        <div className="text-xs font-bold text-stone-800">{m.fullName}</div>
                        <div className="text-[9px] text-stone-400">{m.dateOfBirth || 'Chưa rõ'}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* TYPE: CHILDREN */}
          {type === 'children' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Chọn người mẹ/cha còn lại</label>
                <select 
                  className="w-full border border-stone-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-sky-500 outline-none bg-white"
                  value={otherParentId}
                  onChange={e => setOtherParentId(e.target.value)}
                >
                  <option value="">Không rõ</option>
                  {spouses.map(s => (
                    <option key={s.id} value={s.id}>{s.fullName}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-stone-500 uppercase mb-1">Danh sách các con</label>
                <div className="space-y-2">
                  {childrenList.map((child, index) => (
                    <div key={child.id} className="flex items-center gap-1.5">
                      <span className="text-[10px] text-stone-400 w-3">{index + 1}.</span>
                      <input 
                        type="text" 
                        placeholder="Họ tên..."
                        className="flex-1 border border-stone-200 rounded-lg px-2 py-1.5 text-xs focus:ring-2 focus:ring-sky-500 outline-none"
                        value={child.fullName}
                        onChange={e => {
                          const newList = [...childrenList];
                          newList[index].fullName = e.target.value;
                          setChildrenList(newList);
                        }}
                      />
                      <select 
                        className="w-16 border border-stone-200 rounded-lg px-1 py-1.5 text-xs focus:ring-2 focus:ring-sky-500 outline-none bg-white"
                        value={child.gender}
                        onChange={e => {
                          const newList = [...childrenList];
                          newList[index].gender = e.target.value as any;
                          setChildrenList(newList);
                        }}
                      >
                        <option value="male">Nam</option>
                        <option value="female">Nữ</option>
                      </select>
                      <input 
                        type="text" 
                        placeholder="Năm"
                        className="w-14 border border-stone-200 rounded-lg px-1 py-1.5 text-xs focus:ring-2 focus:ring-sky-500 outline-none"
                        value={child.birthYear}
                        onChange={e => {
                          const newList = [...childrenList];
                          newList[index].birthYear = e.target.value;
                          setChildrenList(newList);
                        }}
                      />
                      <button 
                        onClick={() => handleRemoveChildRow(child.id)}
                        className="text-stone-300 hover:text-rose-500 p-0.5"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
                <button 
                  onClick={handleAddChildRow}
                  className="mt-2 flex items-center gap-1 text-sky-600 font-bold text-[10px] hover:text-sky-700"
                >
                  <Plus size={12} /> Thêm dòng
                </button>
              </div>
            </>
          )}

          {/* TYPE: SPOUSE */}
          {type === 'spouse' && (
            <>
              <div>
                <label className="block text-[10px] font-bold text-rose-500 uppercase mb-1">Họ và Tên *</label>
                <input 
                  type="text" 
                  placeholder="Nhập họ và tên..."
                  className="w-full border border-stone-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-rose-500 outline-none"
                  value={spouseName}
                  onChange={e => setSpouseName(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-rose-500 uppercase mb-1">Năm sinh (Tuỳ chọn)</label>
                <input 
                  type="text" 
                  placeholder="VD: 1980"
                  className="w-full border border-stone-200 rounded-lg px-3 py-2 text-xs focus:ring-2 focus:ring-rose-500 outline-none"
                  value={spouseBirthYear}
                  onChange={e => setSpouseBirthYear(e.target.value)}
                />
              </div>

              <p className="text-[9px] text-stone-400 italic">
                * Giới tính sẽ tự động gán là {member.gender === 'male' ? 'Nữ' : 'Nam'}.
              </p>
            </>
          )}

        </div>

        {/* FOOTER */}
        <div className="p-3 border-t border-stone-100 flex gap-2">
          <button 
            onClick={handleSave}
            className={`flex-1 py-2 rounded-lg font-bold text-white shadow-md transition-all active:scale-95 text-xs ${
              type === 'parent' ? 'bg-stone-400' : 
              type === 'children' ? 'bg-sky-400' : 
              'bg-rose-400'
            }`}
          >
            Lưu {type === 'children' && 'Tất Cả'}
          </button>
          <button 
            onClick={onClose}
            className="px-4 py-2 border border-stone-200 rounded-lg font-bold text-stone-500 hover:bg-stone-50 text-xs"
          >
            Hủy
          </button>
        </div>

      </div>
    </div>
  );
}
