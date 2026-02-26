'use client';

import React, { useState } from 'react';
import WalletDashboard from '@/components/WalletDashboard';
import TransactionSigner from '@/components/TransactionSigner';
import ContractExplorer from '@/components/ContractExplorer';
import StackingInfo from '@/components/StackingInfo';

type Tab = 'wallet' | 'transactions' | 'contracts' | 'stacking';

export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>('wallet');

  const tabs: { key: Tab; label: string; description: string }[] = [
    { key: 'wallet', label: 'Wallet', description: 'Connect, send STX, sign messages' },
    { key: 'transactions', label: 'Transactions', description: 'Build, sign & broadcast' },
    { key: 'contracts', label: 'Contracts', description: 'Explore & call contracts' },
    { key: 'stacking', label: 'Stacking', description: 'PoX stacking info & rewards' },
  ];

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      {/* Header */}
      <header className="bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center">
              <svg
                className="w-6 h-6 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                Stacks Wallet Toolkit
              </h1>
              <p className="text-sm text-zinc-500">
                Complete wallet management for the Stacks blockchain
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex gap-1 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-5 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.key
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Tab Description */}
      <div className="max-w-6xl mx-auto px-4 py-4">
        <p className="text-sm text-zinc-500">
          {tabs.find((t) => t.key === activeTab)?.description}
        </p>
      </div>

      {/* Content */}
      <main className="max-w-6xl mx-auto px-4 pb-12">
        {activeTab === 'wallet' && <WalletDashboard />}
        {activeTab === 'transactions' && <TransactionSigner />}
        {activeTab === 'contracts' && <ContractExplorer />}
        {activeTab === 'stacking' && <StackingInfo />}
      </main>

      {/* Footer */}
      <footer className="bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 py-6">
        <div className="max-w-6xl mx-auto px-4 text-center">
          <p className="text-sm text-zinc-500">
            Stacks Wallet Toolkit - Built with Next.js, @stacks/connect, @stacks/transactions, @stacks/network, @stacks/encryption, @stacks/auth, @stacks/profile, @stacks/common, @stacks/stacking
          </p>
        </div>
      </footer>
    </div>
  );
}
