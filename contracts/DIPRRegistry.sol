// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title DIPRRegistry
 * @author DIPR Team
 * @notice Digital IP Registry - Production grade ERC-721 with soulbound & revocation
 * @dev Implements EIP-5192 minimal soulbound interface
 */
contract DIPRRegistry is ERC721, ERC721URIStorage, Ownable {

    struct IPRecord {
        bytes32 contentHash;
        string metadataURI;
        string jurisdiction;
        uint256 registeredAt;
        bool soulbound;
        bool revoked;
    }

    // Token ID counter starts at 1 (0 reserved as not-exists)
    uint256 private _nextTokenId = 1;

    mapping(uint256 => IPRecord) public records;
    mapping(bytes32 => uint256) public tokenByContentHash;
    mapping(bytes32 => bool) public contentHashExists;

    // EIP-5192 events
    event Locked(uint256 tokenId);
    event Unlocked(uint256 tokenId);

    event IPRegistered(
        uint256 indexed tokenId,
        address indexed owner,
        bytes32 indexed contentHash,
        string metadataURI,
        string jurisdiction,
        bool soulbound,
        uint256 timestamp
    );

    event IPRevoked(
        uint256 indexed tokenId,
        address indexed revokedBy,
        uint256 timestamp
    );

    event IPMetadataUpdated(
        uint256 indexed tokenId,
        string newMetadataURI
    );

    error DuplicateContentHash(bytes32 contentHash, uint256 existingTokenId);
    error TokenIsRevoked(uint256 tokenId);
    error TokenIsSoulbound(uint256 tokenId);
    error NotTokenOwner(uint256 tokenId);
    error InvalidContentHash();
    error InvalidMetadataURI();
    error TokenDoesNotExist(uint256 tokenId);

    constructor(address initialOwner) ERC721("DIPR Registry", "DIPR") Ownable(initialOwner) {}

    /**
     * @notice Register a new IP record
     * @param contentHash SHA-256 hash of the file as bytes32
     * @param metadataURI IPFS URI of metadata JSON (ipfs://CID)
     * @param jurisdiction Legal jurisdiction string
     * @param soulbound Whether token is soulbound (non-transferable)
     */
    function registerIP(
        bytes32 contentHash,
        string calldata metadataURI,
        string calldata jurisdiction,
        bool soulbound
    ) external returns (uint256) {
        if (contentHash == bytes32(0)) revert InvalidContentHash();
        if (bytes(metadataURI).length == 0) revert InvalidMetadataURI();
        if (contentHashExists[contentHash]) {
            revert DuplicateContentHash(contentHash, tokenByContentHash[contentHash]);
        }

        uint256 tokenId = _nextTokenId++;
        
        IPRecord memory newRecord = IPRecord({
            contentHash: contentHash,
            metadataURI: metadataURI,
            jurisdiction: jurisdiction,
            registeredAt: block.timestamp,
            soulbound: soulbound,
            revoked: false
        });

        records[tokenId] = newRecord;
        tokenByContentHash[contentHash] = tokenId;
        contentHashExists[contentHash] = true;

        _safeMint(msg.sender, tokenId);
        _setTokenURI(tokenId, metadataURI);

        if (soulbound) {
            emit Locked(tokenId);
        }

        emit IPRegistered(
            tokenId,
            msg.sender,
            contentHash,
            metadataURI,
            jurisdiction,
            soulbound,
            block.timestamp
        );

        return tokenId;
    }

    /**
     * @notice Revoke a token (admin only, does not burn)
     * @dev Revoked tokens remain queryable but marked as revoked
     */
    function revokeIP(uint256 tokenId) external onlyOwner {
        if (_ownerOf(tokenId) == address(0)) revert TokenDoesNotExist(tokenId);
        IPRecord storage rec = records[tokenId];
        require(!rec.revoked, "Already revoked");
        rec.revoked = true;
        emit IPRevoked(tokenId, msg.sender, block.timestamp);
    }

    /**
     * @notice Check if token is soulbound locked
     */
    function locked(uint256 tokenId) external view returns (bool) {
        if (_ownerOf(tokenId) == address(0)) revert TokenDoesNotExist(tokenId);
        return records[tokenId].soulbound;
    }

    /**
     * @notice Get full record
     */
    function getRecord(uint256 tokenId) external view returns (IPRecord memory) {
        if (_ownerOf(tokenId) == address(0)) revert TokenDoesNotExist(tokenId);
        return records[tokenId];
    }

    /**
     * @notice Check if content hash exists
     */
    function isContentHashRegistered(bytes32 contentHash) external view returns (bool, uint256) {
        if (contentHashExists[contentHash]) {
            return (true, tokenByContentHash[contentHash]);
        }
        return (false, 0);
    }

    /**
     * @notice Override _update to enforce soulbound
     */
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        // Allow minting (from == 0) and burning (to == 0) if needed, but block transfers for soulbound
        if (from != address(0) && to != address(0)) {
            IPRecord memory rec = records[tokenId];
            if (rec.soulbound) {
                revert TokenIsSoulbound(tokenId);
            }
            if (rec.revoked) {
                revert TokenIsRevoked(tokenId);
            }
        }
        return super._update(to, tokenId, auth);
    }

    // Required overrides for ERC721URIStorage
    function tokenURI(uint256 tokenId) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        if (_ownerOf(tokenId) == address(0)) revert TokenDoesNotExist(tokenId);
        return super.tokenURI(tokenId);
    }

    function supportsInterface(bytes4 interfaceId) public view override(ERC721, ERC721URIStorage) returns (bool) {
        return super.supportsInterface(interfaceId);
    }

    /**
     * @notice Total minted count
     */
    function totalSupply() external view returns (uint256) {
        return _nextTokenId - 1;
    }

    /**
     * @notice Next token ID that will be minted
     */
    function nextTokenId() external view returns (uint256) {
        return _nextTokenId;
    }
}
