'use client';

import React, { useState } from 'react';
import {
  createStackingClient,
  getStackingStatus,
  getCycleInfo,
  checkStackingEligibility,
  getRewardInfo,
  getDelegationInfo,
  getPoxInfo,
  getAccountBalanceForStacking,
  getAccountExtendedBalances,
  getSecondsUntilNextCycle,
  getAddressForStacking,
} from '@/lib/stacking-service';

import type {
  StackingInfoResult,
  CycleInfoResult,
  EligibilityResult,
  StackingRewardInfo,
  DelegationInfo,
} from '@/lib/stacking-service';

import type { NetworkType } from '@/lib/wallet-provider';

export default function StackingInfo() {
  const [network, setNetwork] = useState<NetworkType>('testnet');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [stackingStatus, setStackingStatus] = useState<StackingInfoResult | null>(null);
  const [cycleInfo, setCycleInfo] = useState<CycleInfoResult | null>(null);
  const [eligibility, setEligibility] = useState<EligibilityResult | null>(null);
  const [rewardInfo, setRewardInfo] = useState<StackingRewardInfo | null>(null);
  const [delegationInfo, setDelegationInfo] = useState<DelegationInfo | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [secondsUntilCycle, setSecondsUntilCycle] = useState<number | null>(null);
  const [poxData, setPoxData] = useState<Record<string, unknown> | null>(null);
  const [extendedBalances, setExtendedBalances] = useState<Record<string, unknown> | null>(null);

  const handleFetchAll = async () => {
    if (!address) {
      setError('Address is required');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const [status, cycle, eligible, rewards, delegation] = await Promise.all([
        getStackingStatus(address, network),
        getCycleInfo(address, network),
        checkStackingEligibility(address, network),
        getRewardInfo(address, network),
        getDelegationInfo(address, network),
      ]);

      setStackingStatus(status);
      setCycleInfo(cycle);
      setEligibility(eligible);
      setRewardInfo(rewards);
      setDelegationInfo(delegation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch stacking info');
    } finally {
      setLoading(false);
    }
  };

  const handleFetchBalance = async () => {
    if (!address) {
      setError('Address is required');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const bal = await getAccountBalanceForStacking(address, network);
      setBalance(bal.toString());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch balance');
    } finally {
      setLoading(false);
    }
  };

  const handleFetchExtendedBalances = async () => {
    if (!address) {
      setError('Address is required');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const balances = await getAccountExtendedBalances(address, network);
      setExtendedBalances(balances as Record<string, unknown>);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch extended balances');
    } finally {
      setLoading(false);
    }
  };

  const handleFetchPoxInfo = async () => {
    if (!address) {
      setError('Address is required');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const pox = await getPoxInfo(address, network);
      setPoxData(pox as Record<string, unknown>);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch PoX info');
    } finally {
      setLoading(false);
    }
  };

  const handleFetchSecondsUntilCycle = async () => {
    if (!address) {
      setError('Address is required');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const seconds = await getSecondsUntilNextCycle(address, network);
      setSecondsUntilCycle(seconds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch cycle timing');
    } finally {
      setLoading(false);
    }
  };

  const formatMicroStx = (microStx: string): string => {
    const stx = parseInt(microStx) / 1_000_000;
    return stx.toLocaleString(undefined, { maximumFractionDigits: 6 });
  };

  const formatSeconds = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
  };

  return (
    <div className="space-y-6">
      {/* Address Input */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h2 className="text-xl font-semibold mb-4 text-zinc-900 dark:text-zinc-100">
          Stacking Dashboard
        </h2>
        <div className="space-y-3">
          <div className="flex gap-2">
            {(['mainnet', 'testnet', 'devnet'] as NetworkType[]).map((net) => (
              <button
                key={net}
                onClick={() => setNetwork(net)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  network === net
                    ? 'bg-indigo-600 text-white'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {net}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="STX address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleFetchAll}
              disabled={loading}
              className="px-6 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {loading ? 'Loading...' : 'Fetch All Stacking Info'}
            </button>
            <button
              onClick={handleFetchBalance}
              disabled={loading}
              className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              Balance
            </button>
            <button
              onClick={handleFetchExtendedBalances}
              disabled={loading}
              className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm hover:bg-teal-700 disabled:opacity-50 transition-colors"
            >
              Extended Balances
            </button>
            <button
              onClick={handleFetchPoxInfo}
              disabled={loading}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 disabled:opacity-50 transition-colors"
            >
              PoX Info
            </button>
            <button
              onClick={handleFetchSecondsUntilCycle}
              disabled={loading}
              className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm hover:bg-amber-700 disabled:opacity-50 transition-colors"
            >
              Time to Next Cycle
            </button>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4">
          <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Stacking Status */}
      {stackingStatus && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
          <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
            Stacking Status
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <span className="text-sm text-zinc-500">Status</span>
              <p className={`font-semibold ${stackingStatus.stackingActive ? 'text-green-600' : 'text-zinc-500'}`}>
                {stackingStatus.stackingActive ? 'Active' : 'Inactive'}
              </p>
            </div>
            <div>
              <span className="text-sm text-zinc-500">Locked Amount</span>
              <p className="text-zinc-900 dark:text-zinc-100">
                {formatMicroStx(stackingStatus.amountMicroStx)} STX
              </p>
            </div>
            <div>
              <span className="text-sm text-zinc-500">First Reward Cycle</span>
              <p className="text-zinc-900 dark:text-zinc-100">{stackingStatus.firstRewardCycle}</p>
            </div>
            <div>
              <span className="text-sm text-zinc-500">Lock Period</span>
              <p className="text-zinc-900 dark:text-zinc-100">{stackingStatus.lockPeriod} cycles</p>
            </div>
            <div>
              <span className="text-sm text-zinc-500">Unlock Height</span>
              <p className="text-zinc-900 dark:text-zinc-100">{stackingStatus.unlockHeight}</p>
            </div>
            <div>
              <span className="text-sm text-zinc-500">PoX Address</span>
              <p className="font-mono text-xs text-zinc-900 dark:text-zinc-100 break-all">
                {stackingStatus.poxAddress || 'N/A'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Cycle Info */}
      {cycleInfo && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
          <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
            Cycle Information
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <span className="text-sm text-zinc-500">Current Cycle</span>
              <p className="text-2xl font-bold text-indigo-600">{cycleInfo.currentCycle}</p>
            </div>
            <div>
              <span className="text-sm text-zinc-500">Block Height</span>
              <p className="text-zinc-900 dark:text-zinc-100">{cycleInfo.blockHeight}</p>
            </div>
            <div>
              <span className="text-sm text-zinc-500">Cycle Length</span>
              <p className="text-zinc-900 dark:text-zinc-100">{cycleInfo.rewardCycleLength} blocks</p>
            </div>
            <div>
              <span className="text-sm text-zinc-500">Min Stacking Threshold</span>
              <p className="text-zinc-900 dark:text-zinc-100">
                {formatMicroStx(cycleInfo.minStackingThreshold)} STX
              </p>
            </div>
            <div>
              <span className="text-sm text-zinc-500">Total Stacked</span>
              <p className="text-zinc-900 dark:text-zinc-100">
                {formatMicroStx(cycleInfo.totalStacked)} STX
              </p>
            </div>
            <div>
              <span className="text-sm text-zinc-500">Next Cycle Start Block</span>
              <p className="text-zinc-900 dark:text-zinc-100">{cycleInfo.nextCycleStartBlock}</p>
            </div>
          </div>
        </div>
      )}

      {/* Eligibility */}
      {eligibility && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
          <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
            Stacking Eligibility
          </h3>
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-4 h-4 rounded-full ${
                  eligibility.eligible ? 'bg-green-500' : 'bg-red-500'
                }`}
              />
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {eligibility.eligible ? 'Eligible to Stack' : 'Not Eligible'}
              </span>
            </div>
            {eligibility.reason && (
              <p className="text-sm text-zinc-500">{eligibility.reason}</p>
            )}
            <div>
              <span className="text-sm text-zinc-500">Minimum Amount</span>
              <p className="text-zinc-900 dark:text-zinc-100">
                {formatMicroStx(eligibility.minimumAmount)} STX
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Rewards */}
      {rewardInfo && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
          <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
            Reward Information
          </h3>
          <div>
            <span className="text-sm text-zinc-500">Total Rewards</span>
            <p className="text-xl font-bold text-emerald-600">
              {rewardInfo.totalRewards} sats
            </p>
          </div>
          {rewardInfo.rewardSlots.length > 0 && (
            <div className="mt-3">
              <span className="text-sm text-zinc-500">
                Reward Slots ({rewardInfo.rewardSlots.length})
              </span>
              <div className="space-y-1 mt-1 max-h-40 overflow-auto">
                {rewardInfo.rewardSlots.map((slot, i) => (
                  <div key={i} className="bg-zinc-50 dark:bg-zinc-800 rounded p-2 text-xs">
                    <span className="text-zinc-500">Block #{slot.canonicalStacksBlockHeight}</span>
                    <span className="mx-2 text-zinc-300">|</span>
                    <span className="font-mono text-zinc-700 dark:text-zinc-300">
                      {slot.address}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Delegation */}
      {delegationInfo && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
          <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
            Delegation Status
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <span className="text-sm text-zinc-500">Delegated To</span>
              <p className="font-mono text-xs text-zinc-900 dark:text-zinc-100 break-all">
                {delegationInfo.delegatedTo || 'Not delegated'}
              </p>
            </div>
            <div>
              <span className="text-sm text-zinc-500">Delegated Amount</span>
              <p className="text-zinc-900 dark:text-zinc-100">
                {formatMicroStx(delegationInfo.amountMicroStx)} STX
              </p>
            </div>
            <div>
              <span className="text-sm text-zinc-500">Until Block Height</span>
              <p className="text-zinc-900 dark:text-zinc-100">
                {delegationInfo.untilBurnBlockHeight || 'N/A'}
              </p>
            </div>
            <div>
              <span className="text-sm text-zinc-500">PoX Address</span>
              <p className="font-mono text-xs text-zinc-900 dark:text-zinc-100 break-all">
                {delegationInfo.poxAddress || 'N/A'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Balance */}
      {balance && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
          <h3 className="text-lg font-semibold mb-2 text-zinc-900 dark:text-zinc-100">
            Account Balance
          </h3>
          <p className="text-2xl font-bold text-indigo-600">
            {formatMicroStx(balance)} STX
          </p>
        </div>
      )}

      {/* Seconds Until Next Cycle */}
      {secondsUntilCycle !== null && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
          <h3 className="text-lg font-semibold mb-2 text-zinc-900 dark:text-zinc-100">
            Time Until Next Cycle
          </h3>
          <p className="text-2xl font-bold text-amber-600">
            {formatSeconds(secondsUntilCycle)}
          </p>
          <p className="text-sm text-zinc-500">{secondsUntilCycle} seconds</p>
        </div>
      )}

      {/* PoX Data */}
      {poxData && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
          <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
            PoX Contract Info
          </h3>
          <pre className="bg-zinc-100 dark:bg-zinc-800 rounded-lg p-4 text-xs font-mono overflow-auto max-h-64">
            {JSON.stringify(poxData, null, 2)}
          </pre>
        </div>
      )}

      {/* Extended Balances */}
      {extendedBalances && (
        <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
          <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
            Extended Balances
          </h3>
          <pre className="bg-zinc-100 dark:bg-zinc-800 rounded-lg p-4 text-xs font-mono overflow-auto max-h-64">
            {JSON.stringify(extendedBalances, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
