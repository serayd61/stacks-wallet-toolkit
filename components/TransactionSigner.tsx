'use client';

import React, { useState } from 'react';
import {
  buildSTXTransfer,
  buildUnsignedSTXTransfer,
  buildContractCall,
  buildUnsignedContractCall,
  buildContractDeploy,
  buildUnsignedContractDeploy,
  broadcastTx,
  sponsorTx,
  estimateSTXTransferFee,
  estimateContractCallFee,
  fetchNonce,
  deriveAddressFromPrivateKey,
  isValidStacksAddress,
  getPublicKeyFromPrivateKey,
  createPrivateKey,
  signData,
  extractPublicKey,
  compressPubKey,
  buildMessageSignature,
  buildClarityValue,
  clarityToJSON,
  clarityToString,
  clarityToHex,
  hexToClarityValue,
  serializeClarityValue,
  deserializeClarityValue,
  clarityToValue,
  getClarityType,
  getClarityTypeName,
  buildSTXPostCondition,
  buildStandardSTXPostCondition,
  buildContractSTXPostCondition,
  buildStandardFungiblePostCondition,
  buildContractFungiblePostCondition,
  buildStandardNonFungiblePostCondition,
  buildContractNonFungiblePostCondition,
  buildFungiblePostCondition,
  buildNonFungiblePostCondition,
  buildAssetInfo,
  parseAssetString,
  serializePostConditionToHex,
  buildPostConditions,
  buildContractCallPayload,
  buildTokenTransferPayload,
  buildSmartContractPayload,
  isTokenTransfer,
  isContractCall,
  isSmartContract,
  isPoison,
  isCoinbase,
  TransactionVersion,
  AnchorMode,
  PostConditionMode,
  FungibleConditionCode,
  NonFungibleConditionCode,
  ClarityType,
  AddressVersion,
  ChainID,
} from '@/lib/transaction-builder';

import {
  uintCV,
  intCV,
  bufferCV,
  stringAsciiCV,
  stringUtf8CV,
  principalCV,
  contractPrincipalCV,
  standardPrincipalCV,
  trueCV,
  falseCV,
  noneCV,
  someCV,
  listCV,
  tupleCV,
  responseOkCV,
  responseErrorCV,
} from '@stacks/transactions';

import type { NetworkType } from '@/lib/wallet-provider';

export default function TransactionSigner() {
  const [network, setNetwork] = useState<NetworkType>('testnet');
  const [senderKey, setSenderKey] = useState('');
  const [txType, setTxType] = useState<'stx-transfer' | 'contract-call' | 'contract-deploy'>('stx-transfer');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Transfer params
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [memo, setMemo] = useState('');

  // Contract call params
  const [contractAddr, setContractAddr] = useState('');
  const [contractName, setContractName] = useState('');
  const [funcName, setFuncName] = useState('');
  const [funcArgs, setFuncArgs] = useState('');

  // Deploy params
  const [deployName, setDeployName] = useState('');
  const [codeBody, setCodeBody] = useState('');

  // Post conditions
  const [pcPrincipal, setPcPrincipal] = useState('');
  const [pcAmount, setPcAmount] = useState('');
  const [pcCode, setPcCode] = useState('eq');
  const [postConditions, setPostConditions] = useState<string[]>([]);

  // CV Builder
  const [cvType, setCvType] = useState('uint');
  const [cvValue, setCvValue] = useState('');
  const [cvResult, setCvResult] = useState<string | null>(null);

  const handleBuildAndBroadcast = async () => {
    if (!senderKey) {
      setError('Sender key is required');
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const address = deriveAddressFromPrivateKey(senderKey, network);
      const nonce = await fetchNonce(address, network);

      if (txType === 'stx-transfer') {
        if (!recipient || !amount) {
          setError('Recipient and amount are required');
          setLoading(false);
          return;
        }

        const isValid = isValidStacksAddress(recipient);
        if (!isValid) {
          setError('Invalid recipient address');
          setLoading(false);
          return;
        }

        const tx = await buildSTXTransfer({
          senderKey,
          recipientAddress: recipient,
          amount: BigInt(parseFloat(amount) * 1_000_000),
          memo,
          network,
          nonce,
          anchorMode: AnchorMode.Any,
        });

        const fee = await estimateSTXTransferFee(tx, network);
        const txResult = await broadcastTx(tx, network);

        if (txResult.success) {
          setResult(`Transaction broadcast successfully!\nTx ID: ${txResult.txId}\nEstimated fee: ${fee.toString()}`);
        } else {
          setError(`Broadcast failed: ${txResult.error}`);
        }
      } else if (txType === 'contract-call') {
        if (!contractAddr || !contractName || !funcName) {
          setError('Contract address, name, and function name required');
          setLoading(false);
          return;
        }

        const parsedArgs = funcArgs
          ? funcArgs.split(',').map((arg) => {
              const trimmed = arg.trim();
              if (trimmed.startsWith('u')) return uintCV(parseInt(trimmed.slice(1)));
              if (trimmed.startsWith('i')) return intCV(parseInt(trimmed.slice(1)));
              if (trimmed === 'true') return trueCV();
              if (trimmed === 'false') return falseCV();
              if (trimmed === 'none') return noneCV();
              return stringAsciiCV(trimmed);
            })
          : [];

        const tx = await buildContractCall({
          senderKey,
          contractAddress: contractAddr,
          contractName,
          functionName: funcName,
          functionArgs: parsedArgs,
          postConditionMode: PostConditionMode.Allow,
          network,
          nonce,
        });

        const fee = await estimateContractCallFee(tx, network);
        const txResult = await broadcastTx(tx, network);

        if (txResult.success) {
          setResult(`Contract call broadcast!\nTx ID: ${txResult.txId}\nFee: ${fee.toString()}`);
        } else {
          setError(`Broadcast failed: ${txResult.error}`);
        }
      } else if (txType === 'contract-deploy') {
        if (!deployName || !codeBody) {
          setError('Contract name and code body required');
          setLoading(false);
          return;
        }

        const tx = await buildContractDeploy({
          senderKey,
          contractName: deployName,
          codeBody,
          network,
          nonce,
        });

        const txResult = await broadcastTx(tx, network);
        if (txResult.success) {
          setResult(`Contract deployed!\nTx ID: ${txResult.txId}`);
        } else {
          setError(`Deploy failed: ${txResult.error}`);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const handleBuildUnsigned = async () => {
    if (!senderKey) {
      setError('Sender key required for public key derivation');
      return;
    }
    setError(null);
    setResult(null);

    try {
      const publicKey = getPublicKeyFromPrivateKey(senderKey);
      const address = deriveAddressFromPrivateKey(senderKey, network);

      if (txType === 'stx-transfer') {
        const tx = await buildUnsignedSTXTransfer({
          recipientAddress: recipient,
          amount: BigInt(parseFloat(amount || '0') * 1_000_000),
          publicKey,
          memo,
          network,
        });
        setResult(`Unsigned STX transfer built.\nSender: ${address}\nPublic Key: ${publicKey}\nTx Raw Length: ${tx.serialize().toString().length}`);
      } else if (txType === 'contract-call') {
        const tx = await buildUnsignedContractCall({
          contractAddress: contractAddr,
          contractName,
          functionName: funcName,
          functionArgs: [],
          publicKey,
          network,
        });
        setResult(`Unsigned contract call built.\nSender: ${address}\nTx Raw Length: ${tx.serialize().toString().length}`);
      } else {
        const tx = await buildUnsignedContractDeploy(
          publicKey,
          deployName || 'test-contract',
          codeBody || '(define-constant hello 1)',
          network,
        );
        setResult(`Unsigned deploy built.\nSender: ${address}\nTx Raw Length: ${tx.serialize().toString().length}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    }
  };

  const handleAddPostCondition = () => {
    if (!pcPrincipal || !pcAmount) return;

    const pcConfig = JSON.stringify({
      type: 'stx',
      principal: pcPrincipal,
      conditionCode: pcCode,
      amount: pcAmount,
    });
    setPostConditions([...postConditions, pcConfig]);
    setPcPrincipal('');
    setPcAmount('');
  };

  const handleBuildCV = () => {
    try {
      const cv = buildClarityValue(cvType, cvValue || undefined);
      const json = clarityToJSON(cv);
      const str = clarityToString(cv);
      const hex = clarityToHex(cv);
      const serialized = serializeClarityValue(cv);
      const typeName = getClarityTypeName(getClarityType(cv));
      const value = clarityToValue(cv);

      setCvResult(
        JSON.stringify(
          { type: typeName, string: str, hex, json, serialized, value },
          null,
          2,
        ),
      );
    } catch (err) {
      setCvResult(`Error: ${err instanceof Error ? err.message : 'Unknown'}`);
    }
  };

  const handleDeserializeCV = () => {
    try {
      const cv = hexToClarityValue(cvValue);
      const deserialized = deserializeClarityValue(cvValue);
      setCvResult(
        JSON.stringify(
          {
            fromHex: clarityToJSON(cv),
            deserialized: clarityToString(deserialized),
          },
          null,
          2,
        ),
      );
    } catch (err) {
      setCvResult(`Error: ${err instanceof Error ? err.message : 'Unknown'}`);
    }
  };

  const handleDeriveAddress = () => {
    if (!senderKey) return;
    try {
      const address = deriveAddressFromPrivateKey(senderKey, network);
      const pubKey = getPublicKeyFromPrivateKey(senderKey);
      const privKey = createPrivateKey(senderKey);
      const extracted = extractPublicKey(senderKey);

      setResult(
        `Address: ${address}\nPublic Key: ${pubKey}\nExtracted PubKey: ${JSON.stringify(extracted)}\nKey valid: true`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Network & Sender Key */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h2 className="text-xl font-semibold mb-4 text-zinc-900 dark:text-zinc-100">
          Transaction Signer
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
            type="password"
            placeholder="Sender private key (hex)"
            value={senderKey}
            onChange={(e) => setSenderKey(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono text-sm"
          />
          <button
            onClick={handleDeriveAddress}
            className="px-4 py-2 bg-zinc-600 text-white rounded-lg text-sm hover:bg-zinc-700 transition-colors"
          >
            Derive Address & Keys
          </button>
        </div>
      </div>

      {/* Transaction Type */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
          Transaction Type
        </h3>
        <div className="flex gap-2 mb-4">
          {([
            { key: 'stx-transfer', label: 'STX Transfer' },
            { key: 'contract-call', label: 'Contract Call' },
            { key: 'contract-deploy', label: 'Contract Deploy' },
          ] as const).map((item) => (
            <button
              key={item.key}
              onClick={() => setTxType(item.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                txType === item.key
                  ? 'bg-purple-600 text-white'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {txType === 'stx-transfer' && (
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
              placeholder="Memo"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            />
          </div>
        )}

        {txType === 'contract-call' && (
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Contract address"
              value={contractAddr}
              onChange={(e) => setContractAddr(e.target.value)}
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
              value={funcName}
              onChange={(e) => setFuncName(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            />
            <input
              type="text"
              placeholder="Function args (comma-separated: u100, hello, true)"
              value={funcArgs}
              onChange={(e) => setFuncArgs(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            />
          </div>
        )}

        {txType === 'contract-deploy' && (
          <div className="space-y-3">
            <input
              type="text"
              placeholder="Contract name"
              value={deployName}
              onChange={(e) => setDeployName(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            />
            <textarea
              placeholder="Clarity code..."
              value={codeBody}
              onChange={(e) => setCodeBody(e.target.value)}
              rows={8}
              className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-mono text-sm"
            />
          </div>
        )}

        <div className="flex gap-2 mt-4">
          <button
            onClick={handleBuildAndBroadcast}
            disabled={loading}
            className="px-6 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Building...' : 'Build & Broadcast'}
          </button>
          <button
            onClick={handleBuildUnsigned}
            className="px-6 py-2 bg-zinc-600 text-white rounded-lg font-medium hover:bg-zinc-700 transition-colors"
          >
            Build Unsigned
          </button>
        </div>
      </div>

      {/* Post Conditions Builder */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
          Post Conditions
        </h3>
        <div className="space-y-3">
          <input
            type="text"
            placeholder="Principal address"
            value={pcPrincipal}
            onChange={(e) => setPcPrincipal(e.target.value)}
            className="w-full px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
          />
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Amount (uSTX)"
              value={pcAmount}
              onChange={(e) => setPcAmount(e.target.value)}
              className="flex-1 px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            />
            <select
              value={pcCode}
              onChange={(e) => setPcCode(e.target.value)}
              className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            >
              <option value="eq">Equal</option>
              <option value="gt">Greater Than</option>
              <option value="gte">Greater or Equal</option>
              <option value="lt">Less Than</option>
              <option value="lte">Less or Equal</option>
            </select>
          </div>
          <button
            onClick={handleAddPostCondition}
            className="px-4 py-2 bg-amber-600 text-white rounded-lg text-sm hover:bg-amber-700 transition-colors"
          >
            Add Post Condition
          </button>
          {postConditions.length > 0 && (
            <div className="space-y-1">
              {postConditions.map((pc, i) => (
                <div key={i} className="bg-zinc-100 dark:bg-zinc-800 rounded-lg p-2 text-xs font-mono">
                  {pc}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Clarity Value Builder */}
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-sm border border-zinc-200 dark:border-zinc-800">
        <h3 className="text-lg font-semibold mb-3 text-zinc-900 dark:text-zinc-100">
          Clarity Value Builder
        </h3>
        <div className="space-y-3">
          <div className="flex gap-2">
            <select
              value={cvType}
              onChange={(e) => setCvType(e.target.value)}
              className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            >
              <option value="uint">uint</option>
              <option value="int">int</option>
              <option value="bool-true">true</option>
              <option value="bool-false">false</option>
              <option value="principal">principal</option>
              <option value="standard-principal">standard-principal</option>
              <option value="string-ascii">string-ascii</option>
              <option value="string-utf8">string-utf8</option>
              <option value="buffer">buffer (hex)</option>
              <option value="none">none</option>
            </select>
            <input
              type="text"
              placeholder="Value"
              value={cvValue}
              onChange={(e) => setCvValue(e.target.value)}
              className="flex-1 px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleBuildCV}
              className="px-4 py-2 bg-cyan-600 text-white rounded-lg text-sm hover:bg-cyan-700 transition-colors"
            >
              Build CV
            </button>
            <button
              onClick={handleDeserializeCV}
              className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm hover:bg-teal-700 transition-colors"
            >
              Deserialize Hex
            </button>
          </div>
          {cvResult && (
            <pre className="bg-zinc-100 dark:bg-zinc-800 rounded-lg p-3 text-xs font-mono break-all overflow-auto max-h-48">
              {cvResult}
            </pre>
          )}
        </div>
      </div>

      {/* Results */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4">
          <p className="text-red-600 dark:text-red-400 text-sm whitespace-pre-wrap">{error}</p>
        </div>
      )}
      {result && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4">
          <pre className="text-green-700 dark:text-green-400 text-sm whitespace-pre-wrap">{result}</pre>
        </div>
      )}
    </div>
  );
}
