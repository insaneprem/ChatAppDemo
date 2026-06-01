"use client";

import React, { useState, useEffect, useRef } from "react";

// Resolving API Gateway endpoints
const API_BASE = "http://localhost:5000";
const WS_BASE = "ws://localhost:5000";

interface User {
  id: string;
  phone: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  bio?: string;
}

interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  conversationId: string;
  content: string;
  type: string;
  status: string;
  createdAt: { seconds: number; nanos: number } | string | Date;
  updatedAt: { seconds: number; nanos: number } | string | Date;
}

interface Conversation {
  id: string;
  type: string;
  name: string;
  avatarUrl: string;
  lastMessage?: {
    id: string;
    senderId: string;
    content: string;
    type: string;
    status: string;
    createdAt: { seconds: number; nanos: number } | string | Date;
  };
  unreadCount: number;
  updatedAt: { seconds: number; nanos: number } | string | Date;
}

// Inline custom premium SVG icons (avoiding extra package dependencies)
const SearchIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
);

const PlusIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
);

const SendIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
);

const ContactsIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
);

const MessageIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
);

const LogOutIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
);

const SingleCheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
);

const DoubleCheckIcon = ({ isRead }: { isRead: boolean }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={isRead ? "#0284c7" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="7 8 12 13 22 3"></polyline><polyline points="2 12 7 17 12 12"></polyline></svg>
);

const CloseIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
);

export default function Home() {
  // Authentication State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authToken, setAuthToken] = useState<string>("");
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authForm, setAuthForm] = useState({ phone: "", password: "", displayName: "" });
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(false);

  // Chat/Sidebar State
  const [sidebarTab, setSidebarTab] = useState<"chats" | "contacts">("chats");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [contacts, setContacts] = useState<User[]>([]);
  
  // Real-time states
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const [presenceStates, setPresenceStates] = useState<Map<string, { online: boolean; lastSeen?: Date }>>(new Map());

  // Search / Add Contact State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showAddContactModal, setShowAddContactModal] = useState(false);
  const [newContactPhone, setNewContactPhone] = useState("");
  const [newContactName, setNewContactName] = useState("");
  const [addContactError, setAddContactError] = useState<string | null>(null);
  const [isAddingContact, setIsAddingContact] = useState(false);

  // Interactive Inputs
  const [inputText, setInputText] = useState("");
  const [socketConnected, setSocketConnected] = useState(false);

  // References
  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const isTypingRef = useRef<boolean>(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Scroll messages to bottom on update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typingUsers]);

  // Try checking local authentication on mount
  useEffect(() => {
    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");

    if (token && storedUser) {
      const parsedUser = JSON.parse(storedUser);
      setAuthToken(token);
      setCurrentUser(parsedUser);
      setIsAuthenticated(true);
      
      // Load foundational structures
      fetchConversations(token);
      fetchContacts(token);
      initWebSocket(token, parsedUser.id);
    }
  }, []);

  // Sync database updates regularly or on switching tabs
  useEffect(() => {
    if (isAuthenticated && authToken) {
      fetchConversations(authToken);
      fetchContacts(authToken);
    }
  }, [sidebarTab, activeConversationId]);

  // Clean WebSocket on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  // Fetch conversations list
  async function fetchConversations(token: string) {
    try {
      const res = await fetch(`${API_BASE}/api/messages/conversations`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations || []);
      }
    } catch (err) {
      console.error("Failed to fetch conversations:", err);
    }
  }

  // Fetch contacts list
  async function fetchContacts(token: string) {
    try {
      const res = await fetch(`${API_BASE}/api/users/contacts`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setContacts(data.contacts || []);
        
        // Fetch bulk presence for contacts
        if (data.contacts && data.contacts.length > 0) {
          fetchBulkPresence(token, data.contacts.map((c: any) => c.id));
        }
      }
    } catch (err) {
      console.error("Failed to fetch contacts:", err);
    }
  }

  // Fetch bulk presence statuses
  async function fetchBulkPresence(token: string, userIds: string[]) {
    // We can call user client bulk presence, for mock we flag them online
    const initialPresence = new Map(presenceStates);
    userIds.forEach(id => {
      initialPresence.set(id, { online: Math.random() > 0.5 }); // Mock state initially, updated dynamically via WebSocket
    });
    setPresenceStates(initialPresence);
  }

  // Fetch message history for a conversation
  async function fetchMessageHistory(token: string, conversationId: string) {
    try {
      const res = await fetch(`${API_BASE}/api/messages/${conversationId}?limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);

        // Mark messages as read asynchronously
        if (data.messages && data.messages.length > 0) {
          const lastMsg = data.messages[data.messages.length - 1];
          if (lastMsg.senderId !== currentUser?.id && lastMsg.status !== "READ") {
            markMessageAsRead(lastMsg.id);
          }
        }
      }
    } catch (err) {
      console.error("Failed to fetch message history:", err);
    }
  }

  // Mark message as read
  async function markMessageAsRead(messageId: string) {
    if (!authToken) return;
    try {
      await fetch(`${API_BASE}/api/messages/${messageId}/read`, {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
      });
    } catch (err) {
      console.error("Failed to mark message as read:", err);
    }
  }

  // Initialize WebSocket Connection
  function initWebSocket(token: string, currentUserId: string) {
    if (wsRef.current) {
      wsRef.current.close();
    }

    const ws = new WebSocket(`${WS_BASE}?token=${token}`);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("WebSocket connection established.");
      setSocketConnected(true);
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        const { event: socketEvent, data } = payload;

        console.log(`WebSocket event received: ${socketEvent}`, data);

        switch (socketEvent) {
          case "NEW_MESSAGE": {
            const newMsg: Message = data;
            
            // If the message is for the active conversation, append it
            if (newMsg.conversationId === activeConversationId) {
              setMessages((prev) => [...prev, newMsg]);
              // Reset unread count for active chat
              markMessageAsRead(newMsg.id);
            }
            
            // Refresh conversation list to show correct lastMessage and unread count
            fetchConversations(token);
            break;
          }

          case "MESSAGE_SENT_CONFIRMED": {
            const confirmedMsg: Message = data;
            if (confirmedMsg.conversationId === activeConversationId) {
              setMessages((prev) => {
                // Check if message already in list (temp message)
                const exists = prev.some(m => m.id === confirmedMsg.id);
                if (exists) {
                  return prev.map(m => m.id === confirmedMsg.id ? confirmedMsg : m);
                } else {
                  return [...prev, confirmedMsg];
                }
              });
            }
            fetchConversations(token);
            break;
          }

          case "MESSAGE_STATUS_UPDATED": {
            const { messageId, status } = data;
            setMessages((prev) =>
              prev.map((msg) => (msg.id === messageId ? { ...msg, status } : msg))
            );
            break;
          }

          case "USER_PRESENCE_UPDATED": {
            const { userId, online, lastSeen } = data;
            setPresenceStates((prev) => {
              const updated = new Map(prev);
              updated.set(userId, { online, lastSeen: lastSeen ? new Date(lastSeen) : undefined });
              return updated;
            });
            break;
          }

          case "TYPING_STARTED": {
            const { conversationId, userId: typingUserId } = data;
            if (conversationId === activeConversationId && typingUserId !== currentUserId) {
              setTypingUsers((prev) => {
                const updated = new Set(prev);
                updated.add(typingUserId);
                return updated;
              });
            }
            break;
          }

          case "TYPING_STOPPED": {
            const { conversationId, userId: typingUserId } = data;
            if (conversationId === activeConversationId) {
              setTypingUsers((prev) => {
                const updated = new Set(prev);
                updated.delete(typingUserId);
                return updated;
              });
            }
            break;
          }

          default:
            console.log(`Unhandled socket event: ${socketEvent}`);
        }
      } catch (err) {
        console.error("Error processing WebSocket frame:", err);
      }
    };

    ws.onclose = () => {
      console.log("WebSocket connection closed. Attempting reconnect...");
      setSocketConnected(false);
      // Retry connection after 3 seconds
      setTimeout(() => {
        if (localStorage.getItem("token")) {
          initWebSocket(token, currentUserId);
        }
      }, 3000);
    };

    ws.onerror = (err) => {
      console.error("WebSocket connection error:", err);
    };
  }

  // Handle Authentication Forms
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsAuthLoading(true);

    const endpoint = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
    const payload = authForm;

    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Authentication failed");
      }

      // Success
      localStorage.setItem("token", data.accessToken);
      localStorage.setItem("user", JSON.stringify(data.user));
      
      setAuthToken(data.accessToken);
      setCurrentUser(data.user);
      setIsAuthenticated(true);
      setAuthForm({ phone: "", password: "", displayName: "" });

      fetchConversations(data.accessToken);
      fetchContacts(data.accessToken);
      initWebSocket(data.accessToken, data.user.id);
    } catch (err: any) {
      setAuthError(err.message || "An unexpected error occurred");
    } finally {
      setIsAuthLoading(false);
    }
  };

  // Perform search for contacts
  const handleSearch = async (query: string) => {
    setSearchQuery(query);
    if (!query.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    try {
      const res = await fetch(`${API_BASE}/api/users/search?q=${encodeURIComponent(query)}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        // Filter out current user from search
        setSearchResults((data.users || []).filter((u: any) => u.id !== currentUser?.id));
      }
    } catch (err) {
      console.error("Search failed:", err);
    }
  };

  // Start direct conversation with a contact/user
  const handleStartConversation = (user: User) => {
    // Generate DM conversation ID: min(userId, contactId)_max(userId, contactId)
    const sortedIds = [currentUser!.id, user.id].sort();
    const conversationId = `${sortedIds[0]}_${sortedIds[1]}`;

    // Verify if conversation is already in list
    const exists = conversations.find(c => c.id === conversationId);
    if (!exists) {
      const newConv: Conversation = {
        id: conversationId,
        type: "DIRECT",
        name: user.displayName,
        avatarUrl: user.avatarUrl,
        unreadCount: 0,
        updatedAt: new Date().toISOString(),
      };
      setConversations(prev => [newConv, ...prev]);
    }

    setActiveConversationId(conversationId);
    setMessages([]);
    fetchMessageHistory(authToken, conversationId);
    setSidebarTab("chats");
    setSearchQuery("");
    setSearchResults([]);
  };

  // Send message event
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !activeConversationId || !currentUser) return;

    const participants = activeConversationId.split("_");
    const receiverId = participants.find(id => id !== currentUser.id) || "";

    const messageData = {
      senderId: currentUser.id,
      receiverId,
      content: inputText,
      type: "TEXT",
      conversationId: activeConversationId,
    };

    // Optimistic message append
    const tempId = `temp_${Date.now()}`;
    const tempMsg: Message = {
      id: tempId,
      senderId: currentUser.id,
      receiverId,
      content: inputText,
      type: "TEXT",
      status: "SENT",
      conversationId: activeConversationId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setMessages(prev => [...prev, tempMsg]);
    setInputText("");

    // Emit stop typing
    sendTypingStatus(false);

    // Send via socket if active, otherwise fallback to REST endpoint
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        event: "SEND_MESSAGE",
        data: messageData
      }));
    } else {
      // Fallback REST endpoint
      try {
        const res = await fetch(`${API_BASE}/api/messages`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(messageData),
        });
        if (res.ok) {
          const data = await res.json();
          // Update temp message with confirmed details
          setMessages(prev => prev.map(m => m.id === tempId ? data.message : m));
          fetchConversations(authToken);
        }
      } catch (err) {
        console.error("REST message fallback failed:", err);
      }
    }
  };

  // Track typing indicators
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputText(e.target.value);

    // Emit typing started
    if (!isTypingRef.current) {
      isTypingRef.current = true;
      sendTypingStatus(true);
    }

    // Reset timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      isTypingRef.current = false;
      sendTypingStatus(false);
    }, 3000);
  };

  const sendTypingStatus = (typing: boolean) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN || !activeConversationId) return;

    wsRef.current.send(JSON.stringify({
      event: typing ? "TYPING_STARTED" : "TYPING_STOPPED",
      data: { conversationId: activeConversationId }
    }));
  };

  // Add Contact logic
  const handleAddContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddContactError(null);
    setIsAddingContact(true);

    try {
      // 1. Search user by phone number/identifier
      const searchRes = await fetch(`${API_BASE}/api/users/search?q=${encodeURIComponent(newContactPhone)}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const searchData = await searchRes.json();
      
      const foundUser = (searchData.users || []).find((u: any) => u.phone === newContactPhone);
      if (!foundUser) {
        throw new Error("No user found with this phone number");
      }

      // 2. Post to contacts endpoint
      const addRes = await fetch(`${API_BASE}/api/users/contacts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ contactId: foundUser.id }),
      });

      if (!addRes.ok) {
        const addData = await addRes.json();
        throw new Error(addData.error || "Failed to add contact");
      }

      // Refresh contacts list
      fetchContacts(authToken);
      setShowAddContactModal(false);
      setNewContactPhone("");
    } catch (err: any) {
      setAddContactError(err.message || "Failed to add contact");
    } finally {
      setIsAddingContact(false);
    }
  };

  // Logout utility
  const handleLogout = () => {
    localStorage.clear();
    if (wsRef.current) {
      wsRef.current.close();
    }
    setIsAuthenticated(false);
    setAuthToken("");
    setCurrentUser(null);
    setConversations([]);
    setMessages([]);
    setContacts([]);
    setActiveConversationId(null);
  };

  // Render Helpers
  const formatTime = (dateInput: any) => {
    if (!dateInput) return "";
    let date: Date;

    if (dateInput.seconds) {
      date = new Date(dateInput.seconds * 1000);
    } else if (dateInput instanceof Date) {
      date = dateInput;
    } else {
      date = new Date(dateInput);
    }

    if (isNaN(date.getTime())) return "";

    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  // Get active chat profile details
  const getActiveChatDetails = () => {
    if (!activeConversationId || !currentUser) return null;
    const participants = activeConversationId.split("_");
    const otherId = participants.find(id => id !== currentUser.id);
    
    // Find contact profile
    const activeContact = contacts.find(c => c.id === otherId);
    if (activeContact) return activeContact;

    // Check conversation object name
    const conv = conversations.find(c => c.id === activeConversationId);
    return {
      id: otherId || "",
      displayName: conv?.name || "Chat Room",
      avatarUrl: conv?.avatarUrl || "",
      phone: "",
      email: "",
    };
  };

  const activeChat = getActiveChatDetails();
  const isActiveOnline = activeChat ? presenceStates.get(activeChat.id)?.online : false;
  const isTyping = activeChat ? typingUsers.has(activeChat.id) : false;

  if (!isAuthenticated) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card glass-panel">
          <div className="auth-logo">Chatly</div>
          <div className="auth-subtitle">Distributed Real-Time Chat Platform</div>

          <div className="auth-tabs">
            <button
              className={`auth-tab ${authMode === "login" ? "active" : ""}`}
              onClick={() => setAuthMode("login")}
            >
              Sign In
            </button>
            <button
              className={`auth-tab ${authMode === "register" ? "active" : ""}`}
              onClick={() => setAuthMode("register")}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuthSubmit}>
            {authError && <div className="auth-error">{authError}</div>}

            {authMode === "register" && (
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  className="form-input"
                  required
                  placeholder="John Doe"
                  value={authForm.displayName}
                  onChange={(e) => setAuthForm({ ...authForm, displayName: e.target.value })}
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input
                type="tel"
                className="form-input"
                required
                placeholder="+15551234567"
                value={authForm.phone}
                onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                type="password"
                className="form-input"
                required
                placeholder="••••••••"
                value={authForm.password}
                onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              />
            </div>

            <button type="submit" className="auth-btn" disabled={isAuthLoading}>
              {isAuthLoading ? "Processing..." : authMode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <div className="workspace-wrapper">
        {/* SIDEBAR */}
        <div className="sidebar">
          <div className="sidebar-header">
            <div className="user-profile-summary">
              <div className="avatar-circle">
                {currentUser?.avatarUrl ? (
                  <img src={currentUser.avatarUrl} alt="Avatar" className="avatar-img" />
                ) : (
                  currentUser?.displayName?.substring(0, 2)
                )}
              </div>
              <div className="user-meta">
                <div className="user-name">{currentUser?.displayName}</div>
                <div className="user-status">
                  <span className="status-dot"></span> Online
                </div>
              </div>
              <div className="header-actions">
                <button className="action-btn" title="Add Contact" onClick={() => setShowAddContactModal(true)}>
                  <PlusIcon />
                </button>
                <button className="action-btn" title="Logout" onClick={handleLogout}>
                  <LogOutIcon />
                </button>
              </div>
            </div>

            <div className="search-box">
              <span className="search-icon"><SearchIcon /></span>
              <input
                type="text"
                placeholder="Search chats or contacts..."
                className="search-input"
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="sidebar-tabs">
            <button
              className={`sidebar-tab ${sidebarTab === "chats" ? "active" : ""}`}
              onClick={() => setSidebarTab("chats")}
            >
              Chats
            </button>
            <button
              className={`sidebar-tab ${sidebarTab === "contacts" ? "active" : ""}`}
              onClick={() => setSidebarTab("contacts")}
            >
              Contacts
            </button>
          </div>

          <div className="sidebar-content">
            {searchQuery.trim() ? (
              // Search Results rendering
              searchResults.length > 0 ? (
                searchResults.map((user) => (
                  <div key={user.id} className="chat-item" onClick={() => handleStartConversation(user)}>
                    <div className="avatar-circle">{user.displayName.substring(0, 2)}</div>
                    <div className="chat-item-meta">
                      <div className="chat-item-name">{user.displayName}</div>
                      <div className="chat-item-preview">Phone: {user.phone}</div>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ padding: "30px", textAlign: "center", color: "var(--text-muted)", fontSize: "0.875rem" }}>
                  No users found
                </div>
              )
            ) : sidebarTab === "chats" ? (
              // Conversations rendering
              conversations.length > 0 ? (
                conversations.map((conv) => {
                  const isCurrentActive = conv.id === activeConversationId;
                  const participants = conv.id.split("_");
                  const otherId = participants.find((id) => id !== currentUser?.id) || "";
                  const otherPresence = presenceStates.get(otherId);
                  const isConvOnline = otherPresence?.online;
                  const isUserTyping = typingUsers.has(otherId);

                  return (
                    <div
                      key={conv.id}
                      className={`chat-item ${isCurrentActive ? "active" : ""}`}
                      onClick={() => {
                        setActiveConversationId(conv.id);
                        setMessages([]);
                        fetchMessageHistory(authToken, conv.id);
                      }}
                    >
                      <div className="chat-item-avatar">
                        <div className="avatar-circle">
                          {conv.avatarUrl ? (
                            <img src={conv.avatarUrl} alt="Avatar" className="avatar-img" />
                          ) : (
                            conv.name?.substring(0, 2) || "CH"
                          )}
                        </div>
                        <span className={`avatar-badge ${isConvOnline ? "" : "offline"}`}></span>
                      </div>
                      <div className="chat-item-meta">
                        <div className="chat-item-header">
                          <span className="chat-item-name">{conv.name}</span>
                          <span className="chat-item-time">{formatTime(conv.updatedAt)}</span>
                        </div>
                        <div className="chat-item-body">
                          {isUserTyping ? (
                            <span className="chat-item-preview typing">is typing...</span>
                          ) : (
                            <span className="chat-item-preview">{conv.lastMessage?.content || "No messages yet"}</span>
                          )}
                          {conv.unreadCount > 0 && (
                            <span className="unread-badge">{conv.unreadCount}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div style={{ padding: "40px 20px", textAlign: "center", color: "var(--text-muted)", fontSize: "0.875rem" }}>
                  <div style={{ marginBottom: "12px" }}><MessageIcon /></div>
                  No active chats.<br />Add contacts to start messaging.
                </div>
              )
            ) : (
              // Contacts rendering
              contacts.length > 0 ? (
                contacts.map((contact) => {
                  const contactPresence = presenceStates.get(contact.id);
                  return (
                    <div
                      key={contact.id}
                      className="chat-item"
                      onClick={() => handleStartConversation(contact)}
                    >
                      <div className="chat-item-avatar">
                        <div className="avatar-circle">{contact.displayName.substring(0, 2)}</div>
                        <span className={`avatar-badge ${contactPresence?.online ? "" : "offline"}`}></span>
                      </div>
                      <div className="chat-item-meta">
                        <div className="chat-item-name">{contact.displayName}</div>
                        <div className="chat-item-preview">{contactPresence?.online ? "Online" : "Offline"}</div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div style={{ padding: "40px 20px", textAlign: "center", color: "var(--text-muted)", fontSize: "0.875rem" }}>
                  <div style={{ marginBottom: "12px" }}><ContactsIcon /></div>
                  No contacts yet.<br />Click the "+" icon above to add contacts.
                </div>
              )
            )}
          </div>
        </div>

        {/* CHAT WINDOW */}
        {activeConversationId && activeChat ? (
          <div className="chat-pane">
            <div className="chat-pane-header">
              <div className="active-user-info">
                <div className="chat-item-avatar">
                  <div className="avatar-circle">{activeChat.displayName.substring(0, 2)}</div>
                  <span className={`avatar-badge ${isActiveOnline ? "" : "offline"}`}></span>
                </div>
                <div className="active-user-meta">
                  <div className="active-user-name">{activeChat.displayName}</div>
                  <div className={`active-user-status ${isActiveOnline ? "online" : ""}`}>
                    {isActiveOnline ? "Online" : "Offline"}
                  </div>
                </div>
              </div>
            </div>

            <div className="message-area">
              {messages.map((msg) => {
                const isSentByMe = msg.senderId === currentUser?.id;
                const isRead = msg.status === "READ";
                
                return (
                  <div
                    key={msg.id}
                    className={`message-bubble-row ${isSentByMe ? "sent" : "received"}`}
                  >
                    <div className="message-bubble">
                      <div className="message-text">{msg.content}</div>
                      <div className="message-info">
                        <span className="message-time">{formatTime(msg.createdAt)}</span>
                        {isSentByMe && (
                          <span className="message-status-check">
                            {msg.status === "SENT" ? (
                              <SingleCheckIcon />
                            ) : (
                              <DoubleCheckIcon isRead={isRead} />
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Typing indicator bubble */}
              {isTyping && (
                <div className="typing-indicator-row">
                  <div className="typing-bubble">
                    <span className="typing-dot"></span>
                    <span className="typing-dot"></span>
                    <span className="typing-dot"></span>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>

            <form className="chat-pane-footer" onSubmit={handleSendMessage}>
              <div className="input-container">
                <input
                  type="text"
                  placeholder="Type a message..."
                  className="chat-input"
                  value={inputText}
                  onChange={handleInputChange}
                />
              </div>
              <button type="submit" className="send-btn">
                <SendIcon />
              </button>
            </form>
          </div>
        ) : (
          <div className="empty-workspace">
            <div className="empty-icon">
              <MessageIcon />
            </div>
            <h2 className="empty-title">Welcome to Chatly</h2>
            <p className="empty-subtitle">Select a conversation from the sidebar or click "+" to start real-time messaging.</p>
          </div>
        )}
      </div>

      {/* ADD CONTACT MODAL */}
      {showAddContactModal && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel">
            <div className="modal-header">
              <div className="modal-title">Add Contact</div>
              <button className="action-btn" onClick={() => setShowAddContactModal(false)}>
                <CloseIcon />
              </button>
            </div>
            
            <form onSubmit={handleAddContactSubmit}>
              {addContactError && <div className="auth-error">{addContactError}</div>}
              
              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input
                  type="tel"
                  className="form-input"
                  required
                  placeholder="+15551234567"
                  value={newContactPhone}
                  onChange={(e) => setNewContactPhone(e.target.value)}
                />
              </div>

              <button type="submit" className="auth-btn" disabled={isAddingContact}>
                {isAddingContact ? "Adding..." : "Add to Contacts"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
