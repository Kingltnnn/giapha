'use client';

import React, { useMemo } from 'react';
import { FamilyMember } from '@/lib/data';
import { X, Edit2, Info, Users, Phone, Briefcase, MapPin, Trash2, Lock, Flame, Calendar } from 'lucide-react';
// @ts-ignore
import { Solar, Lunar } from 'lunar-javascript';

interface MemberDetailModalProps {
  member: FamilyMember | null;
  allMembers: FamilyMember[];
  onClose: () => void;
  onEdit?: (member: FamilyMember) => void;
  onDelete?: (id: string) => void;
  onAddRelative?: (member: FamilyMember, type: 'child' | 'spouse' | 'parent') => void;
}

export default function MemberDetailModal({ member, allMembers, onClose, onEdit, onDelete, onAddRelative }: MemberDetailModalProps) {
  // --- LUNAR DATE CALCULATION ---
  const lunarBirth = useMemo(() => {
    if (!member?.dateOfBirth) return null;
    try {
      const [y, m, d] = member.dateOfBirth.split('-');
      const solar = Solar.fromYmd(parseInt(y), parseInt(m), parseInt(d));
      const lunar = solar.getLunar();
      return `${lunar.getDay()}/${lunar.getMonth()}/${lunar.getYear()}`;
    } catch (e) {
      return null;
    }
  }, [member]);

  const solarDeath = useMemo(() => {
    if (!member?.dateOfDeath) return null;
    try {
      const [y, m, d] = member.dateOfDeath.split('-');
      const lunar = Lunar.fromYmd(parseInt(y), parseInt(m), parseInt(d));
      const solar = lunar.getSolar();
      return `${solar.getDay()}/${solar.getMonth()}/${solar.getYear()}`;
    } catch (e) {
      return null;
    }
  }, [member]);

  if (!member) return null;

  const isMale = member.gender === 'male';
  const isDeceased = member.status === 'deceased';
  const avatar = member.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(member.fullName || 'U')}&background=random`;

  // --- TÌM NGƯỜI THÂN ---
  const parents = allMembers.filter(m => m.id === member.fatherId || m.id === member.motherId);
  const spouses = allMembers.filter(m => member.spouseIds?.includes(m.id) || m.spouseIds?.includes(member.id));
  const children = allMembers.filter(m => m.fatherId === member.id || m.motherId === member.id);

  // Component phụ hiển thị 1 dòng người thân
  const RelativeRow = ({ person, subText }: { person: FamilyMember, subText?: string }) => (
    <div className="flex items-center justify-between p-2 hover:bg-stone-50 rounded-xl transition-colors group">
      <div className="flex items-center gap-3">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs overflow-hidden shrink-0 ${person.gender === 'male' ? 'bg-sky-600' : 'bg-rose-600'}`}>
          <img src={person.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(person.fullName)}&background=random`} alt={person.fullName} className="w-full h-full object-cover" />
        </div>
        <div className="flex flex-col">
          <span className="text-stone-800 font-medium text-sm">{person.fullName}</span>
          {subText && <span className="text-[10px] text-stone-500 italic">{subText}</span>}
        </div>
      </div>
      <button className="text-stone-300 hover:text-red-500 p-1.5 opacity-0 group-hover:opacity-100 transition-opacity rounded-md hover:bg-red-50">
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-stone-900/40 backdrop-blur-sm">
      {/* Vùng nhấn để đóng */}
      <div className="absolute inset-0 cursor-pointer" onClick={onClose}></div>

      {/* Nội dung Modal */}
      <div className="relative bg-white/95 backdrop-blur-2xl rounded-2xl shadow-2xl w-full max-w-4xl max-h-[95vh] overflow-hidden flex flex-col border border-stone-200 animate-in fade-in zoom-in duration-200">
        
        {/* Nút Đóng & Sửa */}
        <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
          {onEdit && (
            <button 
              onClick={() => onEdit(member)}
              className="flex items-center gap-1 px-3 py-1.5 bg-amber-100/80 text-amber-800 rounded-full hover:bg-amber-200 font-bold text-xs shadow-sm transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sửa</span>
            </button>
          )}
          {onDelete && (
            <button 
              onClick={() => {
                if (confirm('Bạn có chắc chắn muốn xóa thành viên này?')) {
                  onDelete(member.id);
                }
              }}
              className="flex items-center gap-1 px-3 py-1.5 bg-rose-100/80 text-rose-800 rounded-full hover:bg-rose-200 font-bold text-xs shadow-sm transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Xóa</span>
            </button>
          )}
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center bg-stone-100/80 text-stone-600 rounded-full hover:bg-stone-200 hover:text-stone-900 shadow-sm transition-colors cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar pb-6">
          {/* Header Cover */}
          <div className="h-24 sm:h-32 bg-gradient-to-r from-stone-200 via-stone-100 to-stone-200 relative">
            <div className={`absolute -bottom-10 left-6 w-20 h-20 sm:w-24 sm:h-24 rounded-full border-[4px] border-white overflow-hidden shadow-lg z-10 ${isMale ? 'bg-sky-500' : 'bg-rose-500'}`}>
              <img src={avatar} alt={member.fullName} className={`w-full h-full object-cover ${isDeceased ? 'grayscale' : ''}`} />
            </div>
          </div>

          <div className="pt-12 px-6">
            <h1 className="text-xl sm:text-2xl font-serif font-bold text-stone-900 flex items-center flex-wrap gap-2">
              {member.fullName}
              {member.isInLaw && <span className="text-[9px] font-sans font-bold text-amber-600 border border-amber-200 bg-amber-50 rounded px-1.5 py-0.5 uppercase tracking-wider shadow-sm">Con Dâu/Rể</span>}
              {isDeceased && <span className="text-[9px] font-sans font-bold text-stone-500 border bg-stone-100 rounded px-1.5 py-0.5 uppercase tracking-wider shadow-sm">Đã mất</span>}
            </h1>

            {/* Các thẻ Sinh/Tuổi */}
            <div className="mt-4 flex flex-wrap gap-3">
              {member.birthOrder && (
                <div className="bg-white rounded-xl p-3 border border-stone-200 shadow-sm min-w-[120px]">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Info className="w-3.5 h-3.5 text-amber-500" />
                    <h3 className="text-[9px] font-bold text-stone-400 uppercase tracking-widest">Thứ tự</h3>
                  </div>
                  <div className="pl-3 border-l-2 border-stone-100">
                    <p className="text-stone-800 font-bold text-sm">{member.birthOrder}</p>
                  </div>
                </div>
              )}
              <div className="bg-white rounded-xl p-3 border border-stone-200 shadow-sm min-w-[120px]">
                <div className="flex items-center gap-1.5 mb-1.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                  <h3 className="text-[9px] font-bold text-stone-400 uppercase tracking-widest">Sinh</h3>
                </div>
                <div className="pl-3 border-l-2 border-stone-100">
                  <p className="text-stone-800 font-bold text-sm">{member.dateOfBirth?.split('-').reverse().join('/') || 'Chưa rõ'}</p>
                  {lunarBirth && (
                    <p className="text-[10px] text-stone-500 mt-0.5">
                      <span className="text-[9px] opacity-70 mr-1">Âm:</span> {lunarBirth}
                    </p>
                  )}
                </div>
              </div>

              {isDeceased && member.dateOfDeath && (
                <div className="bg-white rounded-xl p-3 border border-stone-200 shadow-sm min-w-[120px]">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <Flame className="w-3.5 h-3.5 text-rose-500" />
                    <h3 className="text-[9px] font-bold text-stone-400 uppercase tracking-widest">Ngày giỗ</h3>
                  </div>
                  <div className="pl-3 border-l-2 border-stone-100">
                    <p className="text-stone-800 font-bold text-sm">{member.dateOfDeath.split('-').reverse().join('/')} (Âm)</p>
                    {solarDeath && (
                      <p className="text-[10px] text-rose-500 mt-0.5">
                        <span className="text-[9px] opacity-70 mr-1">Dương:</span> {solarDeath}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {!isDeceased && member.dateOfBirth && (
                <div className="bg-gradient-to-br from-amber-50 to-orange-50/40 rounded-xl p-3 border border-amber-200/50 shadow-sm min-w-[100px] flex flex-col justify-center">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                    <p className="text-[9px] font-bold text-amber-800/60 uppercase tracking-widest">Tuổi</p>
                  </div>
                  <div className="pl-3">
                    <p className="text-2xl font-black text-amber-800 tracking-tight">
                      {(() => {
                        const birthDate = new Date(member.dateOfBirth);
                        const today = new Date();
                        let age = today.getFullYear() - birthDate.getFullYear();
                        const m = today.getMonth() - birthDate.getMonth();
                        if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
                          age--;
                        }
                        return age;
                      })()} 
                      <span className="text-[10px] font-bold text-amber-700/60 uppercase ml-1">tuổi</span>
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Bố cục Grid chính */}
            <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* CỘT TRÁI (Thông tin chính + Gia đình) */}
              <div className="lg:col-span-2 space-y-6">
                {/* Gia đình */}
                <section>
                  <h2 className="text-sm font-bold text-stone-800 mb-3 flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-600" /> Gia đình
                  </h2>
                  <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-sm">
                    
                    {/* Bố Mẹ */}
                    <div className="mb-4">
                      <h4 className="font-bold text-stone-700 mb-1.5 text-[10px] uppercase tracking-wide">Bố / Mẹ</h4>
                      {parents.length > 0 ? parents.map(p => <RelativeRow key={p.id} person={p} />) : <p className="text-[10px] text-stone-400 italic">Chưa cập nhật</p>}
                    </div>

                    {/* Vợ Chồng */}
                    <div className="mb-4">
                      <h4 className="font-bold text-stone-700 mb-1.5 text-[10px] uppercase tracking-wide">Vợ / Chồng</h4>
                      {spouses.length > 0 ? spouses.map(s => <RelativeRow key={s.id} person={s} />) : <p className="text-[10px] text-stone-400 italic">Chưa cập nhật</p>}
                    </div>

                    {/* Con cái */}
                    <div className="mb-4">
                      <h4 className="font-bold text-stone-700 mb-1.5 text-[10px] uppercase tracking-wide">Con cái</h4>
                      {children.length > 0 ? children.map(c => <RelativeRow key={c.id} person={c} />) : <p className="text-[10px] text-stone-400 italic">Chưa cập nhật</p>}
                    </div>

                    {/* Nút Thêm */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-4 pt-3 border-t border-stone-100">
                      <button 
                        onClick={() => onAddRelative?.(member, 'parent')}
                        className="py-2 border-2 border-dashed border-stone-200 bg-stone-50 hover:bg-stone-100 rounded-lg text-stone-500 font-bold text-[10px] hover:border-amber-400 hover:text-amber-700 transition-all"
                      >
                        + Bố/Mẹ
                      </button>
                      <button 
                        onClick={() => onAddRelative?.(member, 'child')}
                        className="py-2 border-2 border-dashed border-stone-200 bg-stone-50 hover:bg-stone-100 rounded-lg text-stone-500 font-bold text-[10px] hover:border-sky-400 hover:text-sky-700 transition-all"
                      >
                        + Con
                      </button>
                      <button 
                        onClick={() => onAddRelative?.(member, 'spouse')}
                        className="py-2 border-2 border-dashed border-stone-200 bg-stone-50 hover:bg-stone-100 rounded-lg text-stone-500 font-bold text-[10px] hover:border-rose-400 hover:text-rose-700 transition-all"
                      >
                        + Vợ/Chồng
                      </button>
                    </div>
                  </div>
                </section>
              </div>

              {/* CỘT PHẢI (Thông tin liên hệ) */}
              <div className="space-y-6">
                <div className="bg-stone-50 p-4 rounded-xl border border-stone-200 shadow-sm">
                  <h3 className="font-bold text-stone-900 mb-3 flex items-center gap-2 text-xs border-b border-stone-200/60 pb-2">
                    <span className="bg-amber-100/80 text-amber-700 p-1 rounded-lg border border-amber-200/50"><Lock className="w-3 h-3" /></span>
                    Thông tin liên hệ
                  </h3>
                  <dl className="space-y-3 text-xs">
                    <div>
                      <dt className="text-[9px] font-bold text-stone-500 uppercase flex items-center gap-1.5 mb-1"><Phone className="w-3 h-3" /> Số điện thoại</dt>
                      <dd className="text-stone-900 font-bold bg-white px-2.5 py-1.5 rounded-lg border border-stone-200 shadow-sm">{member.phone || 'Chưa rõ'}</dd>
                    </div>
                    <div>
                      <dt className="text-[9px] font-bold text-stone-500 uppercase flex items-center gap-1.5 mb-1"><Briefcase className="w-3 h-3" /> Nghề nghiệp</dt>
                      <dd className="text-stone-900 font-bold bg-white px-2.5 py-1.5 rounded-lg border border-stone-200 shadow-sm">{member.occupation || 'Chưa rõ'}</dd>
                    </div>
                    <div>
                      <dt className="text-[9px] font-bold text-stone-500 uppercase flex items-center gap-1.5 mb-1"><MapPin className="w-3 h-3" /> Nơi ở hiện tại</dt>
                      <dd className="text-stone-900 font-bold bg-white px-2.5 py-1.5 rounded-lg border border-stone-200 shadow-sm leading-tight">{member.address || 'Chưa rõ'}</dd>
                    </div>
                  </dl>
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}