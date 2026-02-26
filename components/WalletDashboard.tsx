'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  connectWallet,
  disconnectWallet,
  isWalletConnected,
  getWalletAddress,
  getWalletAddressForNetwork,
  getWalletPublicKey,
  getWalletProfile,
  getWalletState,
  fetchAccountInfo,
  fetchSTXBalance,
  sendSTXTransfer,
  callContract,
  deployContract,
  signMessage,
  signStructuredData,
  authenticateWallet,
  encryptData,
  decryptData,
  generateKeyPair,
  getNetwork,
  getNetworkUrl,
  getUserSession,
} from '@/lib/wallet-provider';

import type { NetworkType, WalletState } from '@/lib/wallet-provider';

import {
  uintCV,
  stringAsciiCV,
  standardPrincipalCV,
  FungibleConditionCode,
  PostConditionMode,
  ClarityType,
} from '@stacks/transactions';

export default function WalletDashboard() {
  const [walletState, setWalletState] = useState<WalletState>({
    isConnected: false,
    address: null,
    publicKey: null,
    network: 'testnet',
    balance: '0',
    nonce: 0,
    profile: null,
  });

  const [network, setNetwork] = useState<NetworkType>('testnet');
  const [loading, setLoading] = useState(false);
  const [lastTxId, setLastTxId] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // STX Transfer form
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [memo, setMemo] = useState('');

  // Contract Call form
  const [contractAddress, setContractAddress] = useState('');
  const [contractName, setContractName] = useState('');
  const [functionName, setFunctionName] = useState('');

  // Contract Deploy form
  const [deployContractName, setDeployContractName] = useState('');
  const [codeBody, setCodeBody] = useState('');

  // Message signing form
  const [signMessageText, setSignMessageText] = useState('');

  // Encryption
  const [encryptInput, setEncryptInput] = useState('');
  const [encryptedOutput, setEncryptedOutput] = useState('');

  const refreshWalletState = useCallback(async () => {
    const state = getWalletState(network);
    if (state.isConnected && state.address) {
      try {
        const info = await fetchAccountInfo(state.address, network);
        setWalletState({
          ...state,
          balance: info.balance,
          nonce: info.nonce,
        });
      } catch {
        setWalletState(state);
      }
    } else {
      setWalletState(state);
    }
  }, [network]);

  useEffect(() => {
    refreshWalletState();
  }, [refreshWalletState]);

  const handleConnect = () => {
    setError(null);
    connectWallet({
      appName: 'Stacks Wallet Toolkit',
      appIconUrl: '/stacks-logo.png',
      network,
      onFinish: async () => {
        await refreshWalletState();
      },
      onCancel: () => {
        setError('Connection cancelled by user');
      },
    });
  };

  const handleAuthenticate = () => {
    setError(null);
    authenticateWallet(
      'Stacks Wallet Toolkit',
      '/stacks-logo.png',
      async () => {
        await refreshWalletState();
      },
      () => {
        setError('Authentication cancelled');
      },
    );
  };

  const handleDisconnect = () => {
    disconnectWallet();
    setWalletState({
      isConnected: false,
      address: null,
      publicKey: null,
      network,
      balance: '0',
      nonce: 0,
      profile: null,
    });
    setLastTxId(null);
    setSignature(null);
  };

  const handleSendSTX = () => {
    if (!recipient || !amount) {
      setError('Recipient and amount are required');
      return;
    }
    setError(null);
    setLoading(true);

    sendSTXTransfer({
      recipient,
      amount: (parseFloat(amount) * 1_000_000).toString(),
      memo,
      network,
      onFinish: (data) => {
        setLastTxId(data.txId);
        setLoading(false);
        refreshWalletState();
      },
      onCancel: () => {
        setLoading(false);
        setError('Transfer cancelled');
      },
    });
  };

  const handleContractCall = () => {
    if (!contractAddress || !contractName || !functionName) {
      setError('Contract address, name, and function name are required');
      return;
    }
    setError(null);
    setLoading(true);

    callContract({
      contractAddress,
      contractName,
      functionName,
      functionArgs: [uintCV(1)],
      postConditionMode: PostConditionMode.Allow,
      network,
      onFinish: (data) => {
        setLastTxId(data.txId);
        setLoading(false);
      },
      onCancel: () => {
        setLoading(false);
        setError('Contract call cancelled');
      },
    });
  };

  const handleDeployContract = () => {
    if (!deployContractName || !codeBody) {
      setError('Contract name and code body are required');
      return;
    }
    setError(null);
    setLoading(true);

    deployContract({
      contractName: deployContractName,
      codeBody,
      network,
      onFinish: (data) => {
        setLastTxId(data.txId);
        setLoading(false);
      },
      onCancel: () => {
        setLoading(false);
        setError('Deploy cancelled');
      },
    });
  };

  const handleSignMessage = () => {
    if (!signMessageText) {
      setError('Message is required');
      return;
    }
    setError(null);

    signMessage({
      message: signMessageText,
      network,
      onFinish: (data) => {
        setSignature(data.signature);
      },
      onCancel: () => {
        setError('Signing cancelled');
      },
    });
  };

  const handleSignStructuredData = () => {
    setError(null);

    signStructuredData({
      domain: {
        name: stringAsciiCV('Stacks Wallet Toolkit'),
        version: stringAsciiCV('1.0.0'),
        'chain-id': uintCV(1),
      },
      message: {
        content: stringAsciiCV('Hello Stacks!'),
        nonce: uintCV(42),
      },
      network,
      onFinish: (data) => {
        setSignature(data.signature);
      },
      onCancel: () => {
        setError('Structured signing cancelled');
      },
    });
  };

  const handleEncrypt = async () => {
    if (!encryptInput || !walletState.publicKey) {
      setError('Input text and connected wallet required');
      return;
    }
    try {
      const encrypted = await encryptData(encryptInput, walletState.publicKey);
      setEncryptedOutput(encrypted);
    } catch (err) {
      setError('Encryption failed');
    }
  };

  const handleGenerateKeyPair = () => {
    const keyPair = generateKeyPair();
    setEncryptedOutput(JSON.stringify(keyPair, null, 2));
  };

  const formatBalance = (microStx: string): string => {
    const stx = parseInt(microStx) / 1_000_000;
    return stx.toLocaleString(undefined, { maximumFractionDigits: 6 });
  };

  return (
    <div className="space-y-6">
      {/* Network Selection */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h2 className="text-xl font-semibold mb-4 text-zinc-900 dark:text-zinc-100">
          Network
        </h2>
        <div className="flex gap-2">
          {(['mainnet', 'testnet', 'devnet'] as NetworkType[]).map((net) => (
            <button
              key={net}
              onClick={() => setNetwork(net)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                network === net
                  ? 'bg-indigo-600 text-white'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
              }`}
            >
              {net.charAt(0).toUpperCase() + net.slice(1)}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          API: {getNetworkUrl(network)}
        </p>
      </div>

      {/* Wallet Connection */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h2 className="text-xl font-semibold mb-4 text-zinc-900 dark:text-zinc-100">
          Wallet
        </h2>
        {!walletState.isConnected ? (
          <div className="flex gap-3">
            <button
              onClick={handleConnect}
              className="px-6 py-3 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors"
            >
              Connect Wallet
            </button>
            <button
              onClick={handleAuthenticate}
              className="px-6 py-3 bg-zinc-700 text-white rounded-lg font-medium hover:bg-zinc-600 transition-colors"
            >
              Authenticate
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="text-sm text-zinc-500">Address</span>
                <p className="font-mono text-sm text-zinc-900 dark:text-zinc-100 break-all">
                  {walletState.address}
                </p>
              </div>
              <div>
                <span className="text-sm text-zinc-500">Balance</span>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                  {formatBalance(walletState.balance)} STX
                </p>
              </div>
              <div>
                <span className="text-sm text-zinc-500">Nonce</span>
                <p className="text-zinc-900 dark:text-zinc-100">{walletState.nonce}</p>
              </div>
              <div>
                <span className="text-sm text-zinc-500">Public Key</span>
                <p className="font-mono text-xs text-zinc-900 dark:text-zinc-100 break-all">
                  {walletState.publicKey || 'N/A'}
                </p>
              </div>
            </div>
            <button
              onClick={handleDisconnect}
              className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700 transition-colors"
            >
              Disconnect
            </button>
          </div>
        )}
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4">
          <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Last Transaction */}
      {lastTxId && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4">
          <p className="text-green-600 dark:text-green-400 text-sm">
            Transaction submitted: <span className="font-mono">{lastTxId}</span>
          </p>
        </div>
      )}

      {/* Signature Display */}
      {signature && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4">
          <p className="text-blue-600 dark:text-blue-400 text-sm">
            Signature: <span className="font-mono text-xs break-all">{signature}</span>
          </p>
        </div>
      )}

      {/* STX Transfer */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h2 className="text-xl font-semibold mb-4 text-zinc-900 dark:text-zinc-100">
          Send STX
        </h2>
        <div className="space-y-3">
          <input
            type="text"
            placeholder="Recipient address"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <input
            type="number"
            placeholder="Amount (STX)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <input
            type="text"
            placeholder="Memo (optional)"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <button
            onClick={handleSendSTX}
            disabled={loading || !walletState.isConnected}
            className="px-6 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Sending...' : 'Send STX'}
          </button>
        </div>
      </div>

      {/* Contract Call */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h2 className="text-xl font-semibold mb-4 text-zinc-900 dark:text-zinc-100">
          Call Contract
        </h2>
        <div className="space-y-3">
          <input
            type="text"
            placeholder="Contract address (e.g., SP2PABAF9FTAJYNFZH93XENAJ8FVY99RRM50D2JG9)"
            value={contractAddress}
            onChange={(e) => setContractAddress(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <input
            type="text"
            placeholder="Contract name"
            value={contractName}
            onChange={(e) => setContractName(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <input
            type="text"
            placeholder="Function name"
            value={functionName}
            onChange={(e) => setFunctionName(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <button
            onClick={handleContractCall}
            disabled={loading || !walletState.isConnected}
            className="px-6 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Calling...' : 'Call Contract'}
          </button>
        </div>
      </div>

      {/* Deploy Contract */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h2 className="text-xl font-semibold mb-4 text-zinc-900 dark:text-zinc-100">
          Deploy Contract
        </h2>
        <div className="space-y-3">
          <input
            type="text"
            placeholder="Contract name"
            value={deployContractName}
            onChange={(e) => setDeployContractName(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <textarea
            placeholder="Clarity contract code..."
            value={codeBody}
            onChange={(e) => setCodeBody(e.target.value)}
            rows={6}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono text-sm"
          />
          <button
            onClick={handleDeployContract}
            disabled={loading || !walletState.isConnected}
            className="px-6 py-2 bg-emerald-600 text-white rounded-lg font-medium hover:bg-emerald-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Deploying...' : 'Deploy Contract'}
          </button>
        </div>
      </div>

      {/* Message Signing */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h2 className="text-xl font-semibold mb-4 text-zinc-900 dark:text-zinc-100">
          Sign Message
        </h2>
        <div className="space-y-3">
          <input
            type="text"
            placeholder="Message to sign"
            value={signMessageText}
            onChange={(e) => setSignMessageText(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <div className="flex gap-2">
            <button
              onClick={handleSignMessage}
              disabled={!walletState.isConnected}
              className="px-6 py-2 bg-amber-600 text-white rounded-lg font-medium hover:bg-amber-700 disabled:opacity-50 transition-colors"
            >
              Sign Message
            </button>
            <button
              onClick={handleSignStructuredData}
              disabled={!walletState.isConnected}
              className="px-6 py-2 bg-orange-600 text-white rounded-lg font-medium hover:bg-orange-700 disabled:opacity-50 transition-colors"
            >
              Sign Structured Data
            </button>
          </div>
        </div>
      </div>

      {/* Encryption */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h2 className="text-xl font-semibold mb-4 text-zinc-900 dark:text-zinc-100">
          Encryption & Keys
        </h2>
        <div className="space-y-3">
          <input
            type="text"
            placeholder="Text to encrypt"
            value={encryptInput}
            onChange={(e) => setEncryptInput(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <div className="flex gap-2">
            <button
              onClick={handleEncrypt}
              disabled={!walletState.isConnected}
              className="px-6 py-2 bg-cyan-600 text-white rounded-lg font-medium hover:bg-cyan-700 disabled:opacity-50 transition-colors"
            >
              Encrypt
            </button>
            <button
              onClick={handleGenerateKeyPair}
              className="px-6 py-2 bg-teal-600 text-white rounded-lg font-medium hover:bg-teal-700 transition-colors"
            >
              Generate Key Pair
            </button>
          </div>
          {encryptedOutput && (
            <pre className="bg-zinc-100 dark:bg-zinc-800 rounded-lg p-3 text-xs font-mono break-all overflow-auto max-h-40">
              {encryptedOutput}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
