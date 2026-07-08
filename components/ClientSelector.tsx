'use client';

import { useState } from 'react';
import { Portfolio } from '../lib/types';
import { FiPlus, FiUser, FiTrash2 } from 'react-icons/fi';

interface ClientSelectorProps {
  portfolios: Portfolio[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onAdd: (name: string) => void;
  onRemove: (id: string) => void;
}

export default function ClientSelector({
  portfolios,
  activeId,
  onSelect,
  onAdd,
  onRemove
}: ClientSelectorProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim()) {
      onAdd(newName.trim());
      setNewName('');
      setIsAdding(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-gray-800">Managed Clients</h2>
        <button
          onClick={() => setIsAdding(!isAdding)}
          className="flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700"
        >
          <FiPlus /> New Client
        </button>
      </div>

      {isAdding && (
        <form onSubmit={handleSubmit} className="flex gap-2 mb-4">
          <input
            autoFocus
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Client Name"
            className="flex-1 px-3 py-1 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
          />
          <button
            type="submit"
            className="px-3 py-1 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Create
          </button>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {portfolios.length === 0 && !isAdding && (
          <p className="text-sm text-gray-400 italic">No clients yet. Create one to start.</p>
        )}
        {portfolios.map((p) => (
          <div
            key={p.id}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-all cursor-pointer group ${
              activeId === p.id
                ? 'bg-blue-50 border-blue-200 text-blue-700 ring-2 ring-blue-500/20'
                : 'bg-gray-50 border-gray-100 text-gray-600 hover:bg-gray-100'
            }`}
            onClick={() => onSelect(p.id)}
          >
            <FiUser className={activeId === p.id ? 'text-blue-500' : 'text-gray-400'} />
            <span className="font-medium">{p.clientName}</span>
            {portfolios.length > 1 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm(`Remove ${p.clientName}?`)) onRemove(p.id);
                }}
                className="ml-1 p-1 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <FiTrash2 size={14} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
