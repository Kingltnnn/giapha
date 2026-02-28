'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FamilyMember } from '@/lib/data';

interface FamilyTreeGraphProps {
  members: FamilyMember[];
  onNodeClick: (member: FamilyMember) => void;
}

export default function FamilyTreeGraph({ members, onNodeClick }: FamilyTreeGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  
  // Các state hỗ trợ tính năng Kéo - Thả để cuộn sơ đồ
  const [isPressed, setIsPressed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const hasDraggedRef = useRef(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [scrollStart, setScrollStart] = useState({ left: 0, top: 0 });

  // 1. Logic Kéo Thả (Drag to Scroll)
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsPressed(true);
    hasDraggedRef.current = false;
    setDragStart({ x: e.pageX, y: e.pageY });
    if (containerRef.current) {
      setScrollStart({
        left: containerRef.current.scrollLeft,
        top: containerRef.current.scrollTop,
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isPressed || !containerRef.current) return;
    const dx = e.pageX - dragStart.x;
    const dy = e.pageY - dragStart.y;
    if (!hasDraggedRef.current && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
      setIsDragging(true);
      hasDraggedRef.current = true;
    }
    if (hasDraggedRef.current) {
      e.preventDefault();
      containerRef.current.scrollLeft = scrollStart.left - dx;
      containerRef.current.scrollTop = scrollStart.top - dy;
    }
  };

  const handleMouseUpOrLeave = () => {
    setIsPressed(false);
    setIsDragging(false);
  };

  const handleZoomIn = () => setZoom(prev => Math.min(prev + 0.1, 2));
  const handleZoomOut = () => setZoom(prev => Math.max(prev - 0.1, 0.5));
  const handleResetZoom = () => setZoom(1);

  const handleClickCapture = (e: React.MouseEvent) => {
    if (hasDraggedRef.current) {
      e.stopPropagation();
      e.preventDefault();
      hasDraggedRef.current = false;
    }
  };

  // 2. Thuật toán Lọc "Cụ Tổ" (Chỉ lấy gốc huyết thống chính)
  const getRoots = () => {
    if (!members || members.length === 0) return [];
    
    // Tìm những người không có cha mẹ trong danh sách và không phải là con dâu/rể
    const potentialRoots = members.filter(m => !m.fatherId && !m.motherId && !m.isInLaw);
    
    // Lọc bỏ những người là Vợ/Chồng (Dâu/Rể) của Cụ Tổ khác để tránh vẽ 2 cây
    const roots = potentialRoots.filter(r => {
      if (r.gender === 'female') {
        const hasHusbandInRoots = potentialRoots.some(h => 
          h.gender === 'male' && (h.spouseIds?.includes(r.id) || r.spouseIds?.includes(h.id))
        );
        if (hasHusbandInRoots) return false; // Nhường chồng làm Gốc
      }
      return true;
    });

    return roots.length > 0 ? roots : [members[0]];
  };

  const roots = getRoots();

  // 3. Component Đệ quy vẽ từng Nhánh
  const renderTreeNode = (personId: string, visited: Set<string>): React.ReactNode => {
    if (visited.has(personId)) return null;
    visited.add(personId);

    const person = members.find(m => m.id === personId);
    if (!person) return null;

    // Tìm Vợ/Chồng (Gộp chung vào một block ngang)
    const spouses = members.filter(m => 
      person.spouseIds?.includes(m.id) || m.spouseIds?.includes(person.id)
    );
    spouses.forEach(s => visited.add(s.id)); // Đánh dấu vợ/chồng đã duyệt

    // Tìm Con cái (Chỉ lấy con ruột, không lấy con dâu/rể)
    const children = members.filter(m => (m.fatherId === person.id || m.motherId === person.id) && !m.isInLaw);

    const isMale = person.gender === 'male';
    const isDeceased = person.status === 'deceased';
    const avatar = person.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(person.fullName || 'U')}&background=random`;

    return (
      <li key={person.id}>
        <div className="node-container inline-flex flex-col items-center">
          {/* KHỐI NGANG: Gồm Người Gốc và Vợ/Chồng */}
          <div className="flex items-center relative z-10">
            {/* Spacer bên trái để cân bằng với Vợ/Chồng bên phải, giúp Con Ruột nằm giữa để đường kẻ trỏ thẳng vào */}
            {spouses.length > 0 && (
              <div className="flex items-center gap-4 mr-4 opacity-0 pointer-events-none" aria-hidden="true">
                {spouses.map(s => (
                  <div key={`spacer-${s.id}`} className="min-w-[120px] p-3 h-1"></div>
                ))}
              </div>
            )}

            {/* Thẻ Người Gốc / Con Ruột */}
            <div 
              onClick={() => onNodeClick(person)}
              className={`p-3 rounded-xl border-2 bg-white shadow-sm cursor-pointer hover:shadow-md transition-all min-w-[120px] relative ${isMale ? 'border-sky-400 bg-sky-50' : 'border-rose-400 bg-rose-50'} ${isDeceased ? 'opacity-80 grayscale-[0.5]' : ''}`}
            >
              {!person.fatherId && !person.motherId && (
                <div className="absolute -top-2 -right-2 bg-amber-500 text-white text-[8px] px-1.5 py-0.5 rounded-full font-bold shadow-sm z-20">
                  Gốc
                </div>
              )}
              <img src={avatar} className="w-12 h-12 mx-auto rounded-full object-cover border-2 border-white shadow-sm mb-2" alt={person.fullName} />
              <div className="font-bold text-sm text-gray-800 text-center">{person.fullName}</div>
              <div className="text-[10px] text-gray-500 text-center mt-1">{isDeceased ? '✝ Đã mất' : 'Còn sống'}</div>
            </div>

            {/* Các thẻ Vợ/Chồng */}
            {spouses.length > 0 && (
              <div className="flex items-center gap-4 ml-4">
                {spouses.map((spouse, idx) => {
                  const sAvatar = spouse.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(spouse.fullName || 'U')}&background=random`;
                  const sMale = spouse.gender === 'male';
                  const sDeceased = spouse.status === 'deceased';
                  
                  return (
                    <div key={spouse.id} className="relative flex items-center">
                      <div className="absolute -left-4 w-4 border-t-2 border-dashed border-gray-400"></div>
                      {idx === 0 && <div className="absolute top-1/2 -translate-y-1/2 -left-2 w-4 h-4 rounded-full bg-white border border-gray-300 flex items-center justify-center text-[8px] z-20 shadow-sm">💍</div>}
                      
                      <div 
                        onClick={() => onNodeClick(spouse)} 
                        className={`p-3 rounded-xl border-2 bg-white shadow-sm cursor-pointer hover:shadow-md transition-all min-w-[120px] ${sMale ? 'border-sky-400 bg-sky-50' : 'border-rose-400 bg-rose-50'} ${sDeceased ? 'opacity-80 grayscale-[0.5]' : ''}`}
                      >
                        <img src={sAvatar} className="w-12 h-12 mx-auto rounded-full object-cover border-2 border-white shadow-sm mb-2" alt={spouse.fullName} />
                        <div className="font-bold text-sm text-gray-800 text-center">{spouse.fullName}</div>
                        <div className="text-[10px] text-gray-500 text-center mt-1">{sDeceased ? '✝ Đã mất' : 'Còn sống'}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* CÁC THẾ HỆ CON (Đệ quy) */}
        {children.length > 0 && (
          <ul>
            {children.map(child => renderTreeNode(child.id, visited))}
          </ul>
        )}
      </li>
    );
  };

  if (!members || members.length === 0) {
    return <div className="p-10 text-center text-gray-500">Chưa có dữ liệu gia phả.</div>;
  }

  // Khởi tạo một Set dùng một lần cho việc vẽ cây để tránh lặp vô hạn
  const visitedNodes = new Set<string>();

  return (
    <div 
      ref={containerRef}
      className={`w-full h-[600px] overflow-auto bg-gray-50 rounded-2xl border border-gray-200 relative ${isPressed ? "cursor-grabbing" : "cursor-grab"}`}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUpOrLeave}
      onMouseLeave={handleMouseUpOrLeave}
      onClickCapture={handleClickCapture}
      onDragStart={(e) => e.preventDefault()}
    >
      <style>{`
        .css-tree ul { padding-top: 30px; position: relative; display: flex; justify-content: center; padding-left: 0; }
        .css-tree li { float: left; text-align: center; list-style-type: none; position: relative; padding: 30px 10px 0 10px; transition: all 0.3s; }
        
        /* Đường nét ngang nối các con */
        .css-tree li::before, .css-tree li::after {
          content: ''; position: absolute; top: 0; right: 50%; border-top: 2px solid #d6d3d1; width: 50%; height: 30px;
        }
        .css-tree li::after { right: auto; left: 50%; border-left: 2px solid #d6d3d1; }
        
        /* Chỉnh sửa hiển thị cho trường hợp con một */
        .css-tree li:only-child::after { display: none; }
        .css-tree li:only-child::before { content: ''; position: absolute; top: 0; left: 50%; border-left: 2px solid #d6d3d1; width: 0; height: 30px; }
        
        /* Cắt bỏ nét thừa ở Cụ Tổ và các con ngoài cùng */
        .css-tree ul:first-child > li { padding-top: 0px; }
        .css-tree ul:first-child > li::before { display: none; }
        .css-tree li:first-child::before, .css-tree li:last-child::after { border: 0 none; }
        
        /* Bo góc các đường nối rẽ nhánh */
        .css-tree li:last-child::before { border-right: 2px solid #d6d3d1; border-radius: 0 12px 0 0; }
        .css-tree li:first-child::after { border-radius: 12px 0 0 0; }
        
        /* Đường dọc từ cha mẹ trỏ xuống nhánh con */
        .css-tree ul ul::before {
          content: ''; position: absolute; top: 0; left: 50%; border-left: 2px solid #d6d3d1; width: 0; height: 30px;
        }
      `}</style>
      
      <div 
        className={`w-max min-w-full mx-auto p-12 css-tree transition-opacity duration-200 ${isDragging ? "opacity-90" : ""}`}
        style={{ 
          transform: `scale(${zoom})`, 
          transformOrigin: 'top center',
          transition: 'transform 0.2s ease-out'
        }}
      >
        <ul>
          {roots.map(root => (
            <React.Fragment key={root.id}>
              {renderTreeNode(root.id, visitedNodes)}
            </React.Fragment>
          ))}
        </ul>
      </div>

      {/* Zoom Controls */}
      <div className="fixed bottom-10 left-8 flex flex-col gap-2 z-50">
        <button 
          onClick={handleZoomIn}
          className="w-10 h-10 bg-white shadow-lg rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-50 border border-gray-200 transition-all active:scale-90"
          title="Phóng to"
        >
          <span className="text-xl font-bold">+</span>
        </button>
        <button 
          onClick={handleResetZoom}
          className="w-10 h-10 bg-white shadow-lg rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-50 border border-gray-200 transition-all active:scale-90 text-[10px] font-bold"
          title="Reset"
        >
          100%
        </button>
        <button 
          onClick={handleZoomOut}
          className="w-10 h-10 bg-white shadow-lg rounded-full flex items-center justify-center text-gray-600 hover:bg-gray-50 border border-gray-200 transition-all active:scale-90"
          title="Thu nhỏ"
        >
          <span className="text-xl font-bold">−</span>
        </button>
      </div>
    </div>
  );
}
