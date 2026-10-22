"use client";
import { useState } from "react";
import { toast } from "react-toastify";
import axiosInstance from "../utils/axiosInstance";
import { getErrorMessage } from "../utils/errors";

const EMPTY = { name: "", email: "", subject: "", message: "" };

export default function ContactForm() {
  const [form, setForm] = useState(EMPTY);
  const [sending, setSending] = useState(false);

  const field = (key: keyof typeof EMPTY) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value }),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await axiosInstance.post("/api/contact", form);
      toast.success(res.data.message);
      setForm(EMPTY);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to send your message"));
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="field-label">Your name</span>
          <input required maxLength={80} className="input-field" autoComplete="name" {...field("name")} />
        </label>
        <label className="block">
          <span className="field-label">Email</span>
          <input required type="email" className="input-field" autoComplete="email" {...field("email")} />
        </label>
      </div>
      <label className="block">
        <span className="field-label">Subject</span>
        <input required maxLength={150} className="input-field" placeholder="e.g. Question about my order" {...field("subject")} />
      </label>
      <label className="block">
        <span className="field-label">Message</span>
        <textarea required maxLength={3000} rows={5} className="input-field resize-none" {...field("message")} />
      </label>
      <button type="submit" disabled={sending} className="btn-primary btn-lg btn-block">
        {sending ? "Sending..." : "Send message"}
      </button>
    </form>
  );
}
