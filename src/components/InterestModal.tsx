import React from 'react';

import { MessageSquare, X } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const InterestModal = ({ isOpen, onClose, onConfirm }: Props) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-foreground/40">
      <div className="relative w-full max-w-sm bg-muted border border-border rounded-2xl shadow-2xl p-6 animate-in fade-in zoom-in duration-200">
        <button 
          onClick={onClose} 
          className="absolute right-4 top-4 text-muted-foreground hover:text-foreground transition-colors"
        >
          <X size={20} />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="w-12 h-12 bg-blue-600/20 rounded-full flex items-center justify-center mb-4">
            <MessageSquare className="text-blue-700" size={24} />
          </div>

          <h3 className="text-xl font-bold text-foreground mb-2">Aktywacja czatu</h3>
          <p className="text-foreground mb-8 text-sm leading-relaxed">
            Oznaczasz się jako wstępnie zainteresowany tą ofertą i aktywujesz prywatny czat z wynajmującym. Kontynuować?
          </p>

          <div className="flex gap-3 w-full">
            <button 
              onClick={onClose} 
              className="flex-1 px-4 py-2.5 rounded-xl border border-border text-foreground font-medium hover:bg-muted hover:text-foreground transition-all"
            >
              Anuluj
            </button>
            <button 
              onClick={onConfirm} 
              className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-medium hover:bg-primary-hover shadow-sm transition-all"
            >
              Potwierdzam
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
