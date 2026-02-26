import {
  AppConfig,
  UserSession,
  showConnect,
  authenticate,
  showSTXTransfer,
  showContractCall,
  showContractDeploy,
  openSignatureRequestPopup,
  openStructuredDataSignatureRequestPopup,
} from '@stacks/connect';

import {
  StacksMainnet,
  StacksTestnet,
  StacksDevnet,
} from '@stacks/network';

import {
  makeECPrivateKey,
  publicKeyToAddress,
  getPublicKeyFromPrivate,
  encryptContent,
  decryptContent,
  makeAuthResponse,
} from '@stacks/encryption';

import {
  makeAuthRequest,
  verifyAuthRequest,
  verifyAuthResponse,
  isExpirationDateValid,
  isIssuanceDateValid,
  doPublicKeysMatchIssuer,
  doSignaturesMatchPublicKeys,
  isManifestUriValid,
  isRedirectUriValid,
} from '@stacks/auth';

import {
  Profile,
  extractProfile,
  makeProfileZoneFile,
  lookupProfile,
  signProfileToken,
  wrapProfileToken,
  verifyProfileToken,
} from '@stacks/profile';

import {
  HIRO_MAINNET_DEFAULT,
  HIRO_TESTNET_DEFAULT,
  HIRO_MOCKNET_DEFAULT,
  createFetchFn,
  hexToBytes,
  bytesToHex,
  utf8ToBytes,
  asciiToBytes,
  IntegerType,
  intToBigInt,
} from '@stacks/common';

// ============================================================================
// Types
// ============================================================================

export type NetworkType = 'mainnet' | 'testnet' | 'devnet';

export interface WalletState {
  isConnected: boolean;
  address: string | null;
  publicKey: string | null;
  network: NetworkType;
  balance: string;
  nonce: number;
  profile: Record<string, unknown> | null;
}

export interface ConnectOptions {
  appName: string;
  appIconUrl?: string;
  network?: NetworkType;
  onFinish?: (data: { userSession: UserSession; authResponse: string }) => void;
  onCancel?: () => void;
}

export interface STXTransferOptions {
  recipient: string;
  amount: string;
  memo?: string;
  network?: NetworkType;
  onFinish?: (data: { txId: string }) => void;
  onCancel?: () => void;
}

export interface ContractCallOptions {
  contractAddress: string;
  contractName: string;
  functionName: string;
  functionArgs: unknown[];
  postConditions?: unknown[];
  postConditionMode?: number;
  network?: NetworkType;
  onFinish?: (data: { txId: string }) => void;
  onCancel?: () => void;
}

export interface ContractDeployOptions {
  contractName: string;
  codeBody: string;
  network?: NetworkType;
  onFinish?: (data: { txId: string }) => void;
  onCancel?: () => void;
}

export interface SignatureOptions {
  message: string;
  network?: NetworkType;
  onFinish?: (data: { signature: string; publicKey: string }) => void;
  onCancel?: () => void;
}

export interface StructuredSignatureOptions {
  domain: Record<string, unknown>;
  message: Record<string, unknown>;
  network?: NetworkType;
  onFinish?: (data: { signature: string; publicKey: string }) => void;
  onCancel?: () => void;
}

// ============================================================================
// App Configuration
// ============================================================================

const appConfig = new AppConfig(
  ['store_write', 'publish_data'],
  undefined,
  undefined,
  undefined,
  undefined
);

let userSession: UserSession | null = null;

export function getUserSession(): UserSession {
  if (!userSession) {
    userSession = new UserSession({ appConfig });
  }
  return userSession;
}

// ============================================================================
// Network Configuration
// ============================================================================

export function getNetwork(type: NetworkType) {
  switch (type) {
    case 'mainnet':
      return new StacksMainnet();
    case 'testnet':
      return new StacksTestnet();
    case 'devnet':
      return new StacksDevnet();
    default:
      return new StacksTestnet();
  }
}

export function getNetworkUrl(type: NetworkType): string {
  switch (type) {
    case 'mainnet':
      return HIRO_MAINNET_DEFAULT;
    case 'testnet':
      return HIRO_TESTNET_DEFAULT;
    case 'devnet':
      return HIRO_MOCKNET_DEFAULT;
    default:
      return HIRO_TESTNET_DEFAULT;
  }
}

// ============================================================================
// Wallet Connection
// ============================================================================

export function connectWallet(options: ConnectOptions): void {
  const session = getUserSession();
  const network = getNetwork(options.network || 'testnet');

  showConnect({
    appDetails: {
      name: options.appName,
      icon: options.appIconUrl || '/stacks-logo.png',
    },
    userSession: session,
    network,
    onFinish: (payload) => {
      if (options.onFinish) {
        options.onFinish({
          userSession: session,
          authResponse: payload.authResponse,
        });
      }
    },
    onCancel: options.onCancel,
  });
}

export function disconnectWallet(): void {
  const session = getUserSession();
  if (session.isUserSignedIn()) {
    session.signUserOut();
  }
}

export function isWalletConnected(): boolean {
  const session = getUserSession();
  return session.isUserSignedIn();
}

export function getWalletAddress(): string | null {
  const session = getUserSession();
  if (!session.isUserSignedIn()) return null;
  const userData = session.loadUserData();
  return userData.profile?.stxAddress?.testnet || userData.profile?.stxAddress?.mainnet || null;
}

export function getWalletAddressForNetwork(network: NetworkType): string | null {
  const session = getUserSession();
  if (!session.isUserSignedIn()) return null;
  const userData = session.loadUserData();
  if (network === 'mainnet') {
    return userData.profile?.stxAddress?.mainnet || null;
  }
  return userData.profile?.stxAddress?.testnet || null;
}

export function getWalletPublicKey(): string | null {
  const session = getUserSession();
  if (!session.isUserSignedIn()) return null;
  const userData = session.loadUserData();
  return userData.appPrivateKey ? getPublicKeyFromPrivate(userData.appPrivateKey) : null;
}

export function getWalletProfile(): Record<string, unknown> | null {
  const session = getUserSession();
  if (!session.isUserSignedIn()) return null;
  const userData = session.loadUserData();
  return userData.profile || null;
}

// ============================================================================
// STX Transfers
// ============================================================================

export function sendSTXTransfer(options: STXTransferOptions): void {
  const network = getNetwork(options.network || 'testnet');

  showSTXTransfer({
    recipient: options.recipient,
    amount: options.amount,
    memo: options.memo || '',
    network,
    onFinish: (data) => {
      if (options.onFinish) {
        options.onFinish({ txId: data.txId });
      }
    },
    onCancel: options.onCancel,
  });
}

// ============================================================================
// Contract Interactions
// ============================================================================

export function callContract(options: ContractCallOptions): void {
  const network = getNetwork(options.network || 'testnet');

  showContractCall({
    contractAddress: options.contractAddress,
    contractName: options.contractName,
    functionName: options.functionName,
    functionArgs: options.functionArgs as any[],
    postConditions: options.postConditions as any[],
    postConditionMode: options.postConditionMode,
    network,
    onFinish: (data) => {
      if (options.onFinish) {
        options.onFinish({ txId: data.txId });
      }
    },
    onCancel: options.onCancel,
  });
}

export function deployContract(options: ContractDeployOptions): void {
  const network = getNetwork(options.network || 'testnet');

  showContractDeploy({
    contractName: options.contractName,
    codeBody: options.codeBody,
    network,
    onFinish: (data) => {
      if (options.onFinish) {
        options.onFinish({ txId: data.txId });
      }
    },
    onCancel: options.onCancel,
  });
}

// ============================================================================
// Message Signing
// ============================================================================

export function signMessage(options: SignatureOptions): void {
  const network = getNetwork(options.network || 'testnet');

  openSignatureRequestPopup({
    message: options.message,
    network,
    onFinish: (data) => {
      if (options.onFinish) {
        options.onFinish({
          signature: data.signature,
          publicKey: data.publicKey,
        });
      }
    },
    onCancel: options.onCancel,
  });
}

export function signStructuredData(options: StructuredSignatureOptions): void {
  const network = getNetwork(options.network || 'testnet');

  openStructuredDataSignatureRequestPopup({
    domain: options.domain as any,
    message: options.message as any,
    network,
    onFinish: (data) => {
      if (options.onFinish) {
        options.onFinish({
          signature: data.signature,
          publicKey: data.publicKey,
        });
      }
    },
    onCancel: options.onCancel,
  });
}

// ============================================================================
// Authentication
// ============================================================================

export function authenticateWallet(
  appName: string,
  appIconUrl: string,
  onFinish: (payload: { userSession: UserSession; authResponse: string }) => void,
  onCancel?: () => void,
): void {
  const session = getUserSession();
  authenticate({
    appDetails: {
      name: appName,
      icon: appIconUrl,
    },
    userSession: session,
    onFinish: (payload) => {
      onFinish({ userSession: session, authResponse: payload.authResponse });
    },
    onCancel,
  });
}

// ============================================================================
// Encryption Utilities
// ============================================================================

export async function encryptData(content: string, publicKey: string): Promise<string> {
  return encryptContent(content, { publicKey });
}

export async function decryptData(encryptedContent: string, privateKey: string): Promise<string> {
  return decryptContent(encryptedContent, { privateKey }) as Promise<string>;
}

export function generateKeyPair(): { privateKey: string; publicKey: string; address: string } {
  const privateKey = makeECPrivateKey();
  const publicKey = getPublicKeyFromPrivate(privateKey);
  const address = publicKeyToAddress(publicKey);
  return { privateKey, publicKey, address };
}

// ============================================================================
// Auth Verification Utilities
// ============================================================================

export async function createAuthRequest(
  transitPrivateKey: string,
  redirectURI: string,
  manifestURI: string,
  scopes: string[],
): Promise<string> {
  return makeAuthRequest(
    transitPrivateKey,
    redirectURI,
    manifestURI,
    scopes,
  );
}

export async function validateAuthRequest(token: string): Promise<boolean> {
  const isValid = await verifyAuthRequest(token);
  return isValid;
}

export async function validateAuthResponse(token: string, nameLookupURL: string): Promise<boolean> {
  const isValid = await verifyAuthResponse(token, nameLookupURL);
  return isValid;
}

export function checkExpirationDate(token: string): boolean {
  return isExpirationDateValid(token);
}

export function checkIssuanceDate(token: string): boolean {
  return isIssuanceDateValid(token);
}

export function checkPublicKeysMatch(token: string): boolean {
  return doPublicKeysMatchIssuer(token);
}

export function checkSignaturesMatch(token: string): boolean {
  return doSignaturesMatchPublicKeys(token);
}

export function checkManifestUri(token: string, manifestURI: string): boolean {
  return isManifestUriValid(token, manifestURI);
}

export function checkRedirectUri(token: string, redirectURI: string): boolean {
  return isRedirectUriValid(token, redirectURI);
}

// ============================================================================
// Profile Utilities
// ============================================================================

export function createProfile(name: string, description: string): Profile {
  return new Profile({
    '@type': 'Person',
    name,
    description,
  });
}

export function extractUserProfile(token: string): Record<string, unknown> {
  return extractProfile(token) as Record<string, unknown>;
}

export function createProfileZoneFile(origin: string, tokenFileUrl: string): string {
  return makeProfileZoneFile(origin, tokenFileUrl);
}

export async function lookupUserProfile(username: string): Promise<Record<string, unknown>> {
  return lookupProfile({ username }) as Promise<Record<string, unknown>>;
}

export function signProfile(profile: Record<string, unknown>, privateKey: string): string {
  return signProfileToken(profile, privateKey);
}

export function wrapProfile(token: string): Record<string, unknown> {
  return wrapProfileToken(token) as Record<string, unknown>;
}

export function verifyProfile(token: string, publicKeyOrAddress: string): Record<string, unknown> {
  return verifyProfileToken(token, publicKeyOrAddress) as Record<string, unknown>;
}

// ============================================================================
// Common Utilities
// ============================================================================

export function hexStringToBytes(hex: string): Uint8Array {
  return hexToBytes(hex);
}

export function bytesToHexString(bytes: Uint8Array): string {
  return bytesToHex(bytes);
}

export function stringToUtf8Bytes(str: string): Uint8Array {
  return utf8ToBytes(str);
}

export function stringToAsciiBytes(str: string): Uint8Array {
  return asciiToBytes(str);
}

export function toIntegerType(value: IntegerType): bigint {
  return intToBigInt(value);
}

export function createCustomFetchFn(options?: { referrer?: string }): typeof fetch {
  return createFetchFn(options);
}

export function makeAuthResponseToken(
  privateKey: string,
  profile: Record<string, unknown>,
  username?: string,
  metadata?: Record<string, unknown>,
  coreToken?: string,
  appPrivateKey?: string,
  expiresAt?: number,
  transitPublicKey?: string,
  hubUrl?: string,
  blockstackAPIUrl?: string,
  associationToken?: string,
): string {
  return makeAuthResponse(
    privateKey,
    profile,
    username,
    metadata as any,
    coreToken,
    appPrivateKey,
    expiresAt,
    transitPublicKey,
    hubUrl,
    blockstackAPIUrl,
    associationToken,
  );
}

// ============================================================================
// Wallet State Management
// ============================================================================

export function getWalletState(network: NetworkType = 'testnet'): WalletState {
  const session = getUserSession();
  const isConnected = session.isUserSignedIn();

  if (!isConnected) {
    return {
      isConnected: false,
      address: null,
      publicKey: null,
      network,
      balance: '0',
      nonce: 0,
      profile: null,
    };
  }

  const userData = session.loadUserData();
  const address = network === 'mainnet'
    ? userData.profile?.stxAddress?.mainnet
    : userData.profile?.stxAddress?.testnet;

  return {
    isConnected: true,
    address: address || null,
    publicKey: userData.appPrivateKey
      ? getPublicKeyFromPrivate(userData.appPrivateKey)
      : null,
    network,
    balance: '0',
    nonce: 0,
    profile: userData.profile || null,
  };
}

export async function fetchAccountInfo(
  address: string,
  network: NetworkType = 'testnet',
): Promise<{ balance: string; nonce: number }> {
  const baseUrl = getNetworkUrl(network);
  const fetchFn = createFetchFn();
  try {
    const response = await fetchFn(`${baseUrl}/v2/accounts/${address}?proof=0`);
    const data = await response.json();
    return {
      balance: data.balance || '0',
      nonce: data.nonce || 0,
    };
  } catch {
    return { balance: '0', nonce: 0 };
  }
}

export async function fetchSTXBalance(
  address: string,
  network: NetworkType = 'testnet',
): Promise<string> {
  const info = await fetchAccountInfo(address, network);
  return info.balance;
}
