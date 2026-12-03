import React from 'react';
import { createPortal } from 'react-dom';

interface ModalPortalProps {
  children: React.ReactNode;
}

/**
 * Đưa Modal / Drawer ra thẳng document.body để tránh bị cắt khung (clip)
 * khi thẻ cha có CSS transform (như animate-fade-up) hoặc overflow-hidden.
 */
export const ModalPortal: React.FC<ModalPortalProps> = ({ children }) => {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
};
