"use client";
import { useState } from "react";
import { toast } from "react-toastify";
import axiosInstance from "../utils/axiosInstance";
import { getErrorMessage } from "../utils/errors";
import { useT } from "../i18n";

const EMPTY = { name: "", email: "", subject: "", message: "" };

export default function ContactForm() {
  const [form, setForm] = useState(EMPTY);
  const [sending, setSending] = useState(false);
  const t = useT();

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
      toast.error(getErrorMessage(err, t("contact.failed")));
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="field-label">{t("contact.name")}</span>
          <input required maxLength={80} className="input-field" autoComplete="name" {...field("name")} />
        </label>
        <label className="block">
          <span className="field-label">{t("contact.email")}</span>
          <input required type="email" className="input-field" autoComplete="email" {...field("email")} />
        </label>
      </div>
      <label className="block">
        <span className="field-label">{t("contact.subject")}</span>
        <input required maxLength={150} className="input-field" placeholder={t("contact.subjectPlaceholder")} {...field("subject")} />
      </label>
      <label className="block">
        <span className="field-label">{t("contact.message")}</span>
        <textarea required maxLength={3000} rows={5} className="input-field resize-none" {...field("message")} />
      </label>
      <button type="submit" disabled={sending} className="btn-primary btn-lg btn-block">
        {sending ? t("contact.sending") : t("contact.send")}
      </button>
    </form>
  );
}
