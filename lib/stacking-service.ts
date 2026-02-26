import { StackingClient } from '@stacks/stacking';
import { StacksMainnet, StacksTestnet, StacksDevnet } from '@stacks/network';
import { getAddressFromPrivateKey, TransactionVersion } from '@stacks/transactions';
import { HIRO_MAINNET_DEFAULT, HIRO_TESTNET_DEFAULT, HIRO_MOCKNET_DEFAULT } from '@stacks/common';

import type { NetworkType } from './wallet-provider';

// ============================================================================
// Types
// ============================================================================

export interface StackingInfoResult {
  stackingActive: boolean;
  amountMicroStx: string;
  firstRewardCycle: number;
  lockPeriod: number;
  unlockHeight: number;
  poxAddress: string | null;
}

export interface CycleInfoResult {
  currentCycle: number;
  rewardCycleLength: number;
  blockHeight: number;
  minStackingThreshold: string;
  totalStacked: string;
  nextCycleStartBlock: number;
}

export interface EligibilityResult {
  eligible: boolean;
  reason?: string;
  minimumAmount: string;
}

export interface RewardSlot {
  canonicalStacksBlockHash: string;
  canonicalStacksBlockHeight: number;
  address: string;
  slotIndex: number;
}

export interface StackingRewardInfo {
  totalRewards: string;
  rewardSlots: RewardSlot[];
}

export interface DelegationInfo {
  delegatedTo: string | null;
  amountMicroStx: string;
  untilBurnBlockHeight: number | null;
  poxAddress: string | null;
}

// ============================================================================
// Network Helper
// ============================================================================

function resolveNetwork(type: NetworkType = 'testnet') {
  switch (type) {
    case 'mainnet': return new StacksMainnet();
    case 'testnet': return new StacksTestnet();
    case 'devnet': return new StacksDevnet();
    default: return new StacksTestnet();
  }
}

function resolveApiUrl(type: NetworkType = 'testnet'): string {
  switch (type) {
    case 'mainnet': return HIRO_MAINNET_DEFAULT;
    case 'testnet': return HIRO_TESTNET_DEFAULT;
    case 'devnet': return HIRO_MOCKNET_DEFAULT;
    default: return HIRO_TESTNET_DEFAULT;
  }
}

// ============================================================================
// Client Factory
// ============================================================================

export function createStackingClient(
  address: string,
  network: NetworkType = 'testnet',
): StackingClient {
  const net = resolveNetwork(network);
  return new StackingClient(address, net);
}

// ============================================================================
// Stacking Info
// ============================================================================

export async function getStackingStatus(
  address: string,
  network: NetworkType = 'testnet',
): Promise<StackingInfoResult> {
  const client = createStackingClient(address, network);

  try {
    const status = await client.getStatus();

    if (status.stacked) {
      return {
        stackingActive: true,
        amountMicroStx: status.details.amount_microstx.toString(),
        firstRewardCycle: status.details.first_reward_cycle,
        lockPeriod: status.details.lock_period,
        unlockHeight: status.details.unlock_height,
        poxAddress: status.details.pox_address?.hashbytes
          ? `${status.details.pox_address.version}:${status.details.pox_address.hashbytes}`
          : null,
      };
    }

    return {
      stackingActive: false,
      amountMicroStx: '0',
      firstRewardCycle: 0,
      lockPeriod: 0,
      unlockHeight: 0,
      poxAddress: null,
    };
  } catch (error) {
    return {
      stackingActive: false,
      amountMicroStx: '0',
      firstRewardCycle: 0,
      lockPeriod: 0,
      unlockHeight: 0,
      poxAddress: null,
    };
  }
}

// ============================================================================
// Cycle Info
// ============================================================================

export async function getCycleInfo(
  address: string,
  network: NetworkType = 'testnet',
): Promise<CycleInfoResult> {
  const client = createStackingClient(address, network);
  const apiUrl = resolveApiUrl(network);

  try {
    const poxInfo = await client.getPoxInfo();
    const coreInfo = await client.getCoreInfo();

    const rewardCycleLength = poxInfo.reward_cycle_length;
    const currentCycle = poxInfo.current_cycle.id;
    const blockHeight = coreInfo.burn_block_height;
    const minStackingThreshold = poxInfo.min_amount_ustx.toString();
    const totalStacked = poxInfo.current_cycle.stacked_ustx.toString();
    const nextCycleStartBlock = (currentCycle + 1) * rewardCycleLength + poxInfo.first_burnchain_block_height;

    return {
      currentCycle,
      rewardCycleLength,
      blockHeight,
      minStackingThreshold,
      totalStacked,
      nextCycleStartBlock,
    };
  } catch (error) {
    return {
      currentCycle: 0,
      rewardCycleLength: 0,
      blockHeight: 0,
      minStackingThreshold: '0',
      totalStacked: '0',
      nextCycleStartBlock: 0,
    };
  }
}

// ============================================================================
// Eligibility
// ============================================================================

export async function checkStackingEligibility(
  address: string,
  network: NetworkType = 'testnet',
): Promise<EligibilityResult> {
  const client = createStackingClient(address, network);

  try {
    const poxInfo = await client.getPoxInfo();
    const balanceInfo = await client.getAccountBalance();
    const minimumAmount = poxInfo.min_amount_ustx.toString();
    const balance = balanceInfo.toString();

    if (BigInt(balance) < BigInt(minimumAmount)) {
      return {
        eligible: false,
        reason: `Insufficient balance. You have ${balance} uSTX but the minimum is ${minimumAmount} uSTX.`,
        minimumAmount,
      };
    }

    const eligible = await client.canStack({
      poxAddress: address,
      cycles: 1,
    });

    return {
      eligible: eligible.eligible,
      reason: eligible.eligible ? undefined : 'Not eligible based on current PoX contract state',
      minimumAmount,
    };
  } catch (error) {
    return {
      eligible: false,
      reason: error instanceof Error ? error.message : 'Unknown error checking eligibility',
      minimumAmount: '0',
    };
  }
}

// ============================================================================
// Reward Info
// ============================================================================

export async function getRewardInfo(
  address: string,
  network: NetworkType = 'testnet',
): Promise<StackingRewardInfo> {
  const apiUrl = resolveApiUrl(network);

  try {
    const response = await fetch(
      `${apiUrl}/extended/v1/burnchain/rewards/${address}`,
    );
    const data = await response.json();

    const totalRewards = (data.results || []).reduce(
      (sum: bigint, r: { reward_amount: string }) => sum + BigInt(r.reward_amount || '0'),
      BigInt(0),
    ).toString();

    const rewardSlots: RewardSlot[] = (data.results || []).map(
      (r: Record<string, unknown>) => ({
        canonicalStacksBlockHash: r.canonical_stacks_block_hash || '',
        canonicalStacksBlockHeight: r.canonical_stacks_block_height || 0,
        address: r.recipient || '',
        slotIndex: r.slot_index || 0,
      }),
    );

    return { totalRewards, rewardSlots };
  } catch (error) {
    return { totalRewards: '0', rewardSlots: [] };
  }
}

// ============================================================================
// Delegation Info
// ============================================================================

export async function getDelegationInfo(
  address: string,
  network: NetworkType = 'testnet',
): Promise<DelegationInfo> {
  const client = createStackingClient(address, network);

  try {
    const delegationInfo = await client.getDelegationStatus();

    if (delegationInfo.delegated) {
      return {
        delegatedTo: delegationInfo.details.delegated_to,
        amountMicroStx: delegationInfo.details.amount_micro_stx.toString(),
        untilBurnBlockHeight: delegationInfo.details.until_burn_ht || null,
        poxAddress: delegationInfo.details.pox_address
          ? `${delegationInfo.details.pox_address.version}:${delegationInfo.details.pox_address.hashbytes}`
          : null,
      };
    }

    return {
      delegatedTo: null,
      amountMicroStx: '0',
      untilBurnBlockHeight: null,
      poxAddress: null,
    };
  } catch (error) {
    return {
      delegatedTo: null,
      amountMicroStx: '0',
      untilBurnBlockHeight: null,
      poxAddress: null,
    };
  }
}

// ============================================================================
// PoX Info
// ============================================================================

export async function getPoxInfo(
  address: string,
  network: NetworkType = 'testnet',
) {
  const client = createStackingClient(address, network);
  return client.getPoxInfo();
}

export async function getAccountBalanceForStacking(
  address: string,
  network: NetworkType = 'testnet',
): Promise<bigint> {
  const client = createStackingClient(address, network);
  return client.getAccountBalance();
}

export async function getAccountExtendedBalances(
  address: string,
  network: NetworkType = 'testnet',
) {
  const client = createStackingClient(address, network);
  return client.getAccountExtendedBalances();
}

export async function getSecondsUntilNextCycle(
  address: string,
  network: NetworkType = 'testnet',
): Promise<number> {
  const client = createStackingClient(address, network);
  return client.getSecondsUntilNextCycle();
}

// ============================================================================
// Address from Key
// ============================================================================

export function getAddressForStacking(
  privateKey: string,
  network: NetworkType = 'testnet',
): string {
  const version = network === 'mainnet'
    ? TransactionVersion.Mainnet
    : TransactionVersion.Testnet;
  return getAddressFromPrivateKey(privateKey, version);
}
