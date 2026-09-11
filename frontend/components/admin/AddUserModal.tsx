"use client";

import { useState } from "react";
import { X, UserPlus, Mail, User, Lock, Shield, Check } from "lucide-react";
import { adminRegisterUser, type AdminCreateUserPayload } from "@/lib/api";

interface AddUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserCreated: () => void;
}

export function AddUserModal({ isOpen, onClose, onUserCreated }: AddUserModalProps) {
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"user" | "admin">("user");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email || !email.includes("@")) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (!username || username.trim().length < 3) {
      setErrorMessage("Username must be at least 3 characters.");
      return;
    }
    if (!password || password.length < 6) {
      setErrorMessage("Password must be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: AdminCreateUserPayload = {
        email: email.trim(),
        username: username.trim(),
        password,
        full_name: fullName.trim() || undefined,
        role,
      };

      await adminRegisterUser(payload);
      setSuccessMessage(`Account @${username} successfully registered! They can now log in.`);
      
      setTimeout(() => {
        onUserCreated();
        onClose();
        // Reset form
        setFullName("");
        setUsername("");
        setEmail("");
        setPassword("");
        setRole("user");
        setSuccessMessage(null);
      }, 1200);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to register user account.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
      <div className="relative w-full max-w-md bg-[#131518] rounded-lg shadow-2xl p-6 text-[#D7D9D9] font-sans space-y-5 animate-in fade-in duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-md bg-[#06b6d4]/15 text-[#06b6d4]">
              <UserPlus size={18} />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-semibold text-[#EDEDED] tracking-wide">
                Register New User Account
              </h2>
              <p className="text-[11px] text-[#696E71]">
                Create portal credentials for team analysts and administrators
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-[#696E71] hover:text-[#EDEDED] hover:bg-[#1C1F23] transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Error / Success Feedback */}
        {errorMessage && (
          <div className="p-3 rounded-md bg-[#1F1516] text-[#E06C75] text-xs leading-relaxed">
            {errorMessage}
          </div>
        )}
        {successMessage && (
          <div className="p-3 rounded-md bg-[#152317] text-[#4ADE80] text-xs flex items-center gap-2">
            <Check size={14} className="shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Registration Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* Full Name */}
          <div className="space-y-1">
            <label className="text-xs text-[#92979A] font-medium flex items-center gap-1.5">
              <User size={13} className="text-[#696E71]" />
              <span>Full Name</span>
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Commander Vikram Roy"
              className="w-full bg-[#181a1e] rounded-md px-3 py-2 text-xs sm:text-sm text-[#EDEDED] placeholder-[#555B60] outline-none focus:ring-1 focus:ring-[#06b6d4] transition-all"
            />
          </div>

          {/* Username & Email Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#92979A] font-medium">
                Username <span className="text-[#06b6d4]">*</span>
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. vroy"
                className="w-full bg-[#181a1e] rounded-md px-3 py-2 text-xs sm:text-sm text-[#EDEDED] placeholder-[#555B60] outline-none focus:ring-1 focus:ring-[#06b6d4] transition-all"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#92979A] font-medium flex items-center gap-1">
                <Mail size={12} className="text-[#696E71]" />
                <span>Email <span className="text-[#06b6d4]">*</span></span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vroy@satquery.ai"
                className="w-full bg-[#181a1e] rounded-md px-3 py-2 text-xs sm:text-sm text-[#EDEDED] placeholder-[#555B60] outline-none focus:ring-1 focus:ring-[#06b6d4] transition-all"
              />
            </div>
          </div>

          {/* Password & Clearance Role Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#92979A] font-medium flex items-center gap-1">
                <Lock size={12} className="text-[#696E71]" />
                <span>Password <span className="text-[#06b6d4]">*</span></span>
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full bg-[#181a1e] rounded-md px-3 py-2 text-xs sm:text-sm text-[#EDEDED] placeholder-[#555B60] outline-none focus:ring-1 focus:ring-[#06b6d4] transition-all"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs text-[#92979A] font-medium flex items-center gap-1">
                <Shield size={12} className="text-[#696E71]" />
                <span>Role / Clearance</span>
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as "user" | "admin")}
                className="w-full bg-[#181a1e] rounded-md px-3 py-2 text-xs sm:text-sm text-[#EDEDED] outline-none focus:ring-1 focus:ring-[#06b6d4] transition-all cursor-pointer"
              >
                <option value="user">Geospatial Analyst (User)</option>
                <option value="admin">Administrator (Admin)</option>
              </select>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-md text-xs sm:text-sm text-[#92979A] hover:text-[#EDEDED] hover:bg-[#1C1F23] transition-colors cursor-pointer font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#06b6d4] hover:bg-[#0891b2] text-[#101214] font-semibold text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              <UserPlus size={14} />
              <span>{isSubmitting ? "Creating Account..." : "Create Account"}</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
