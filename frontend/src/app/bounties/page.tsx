"use client";
import { useState, useEffect, useContext } from "react";
import Link from "next/link";
import axiosInstance from "../../utils/axiosInstance";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import { getErrorMessage } from "../../utils/errors";
import { useDialog } from "../../components/ui/DialogProvider";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import SafeImage from "../../components/ui/SafeImage";
import { Plus, Trophy, Coins, Check, ChefHat, Send } from "lucide-react";
import { useContent, useT } from "../../i18n";
import { returnHref } from "../../utils/next";

type Submission = {
  _id: string;
  status: "Pending" | "Accepted";
  recipe?: { _id: string; title: string; titleBn?: string; images?: string[] };
  submittedBy?: { _id: string; name: string };
};

type Bounty = {
  _id: string;
  title: string;
  description: string;
  rewardPoints: number;
  status: "Open" | "Fulfilled" | "Cancelled";
  requester?: { _id: string; name: string };
  submissions: Submission[];
};

export default function Bounties() {
  const { token, navigate, userId, user, refreshUser } = useContext(ShopContext)!;
  const dialog = useDialog();
  const [bounties, setBounties] = useState<Bounty[]>([]);
  const [myRecipes, setMyRecipes] = useState<{ _id: string; title: string; titleBn?: string }[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createData, setCreateData] = useState({ title: "", description: "", rewardPoints: 10 });
  
  const [showSubmitModal, setShowSubmitModal] = useState<string | null>(null); // holds bountyId
  const [selectedRecipe, setSelectedRecipe] = useState("");
  const t = useT();
  const content = useContent();

  const fetchBounties = async () => {
    try {
      const res = await axiosInstance.get("/api/bounty");
      if (res.data.success) {
        setBounties(res.data.bounties);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    queueMicrotask(() => {
      fetchBounties();
    });
  }, []);

  const openSubmitModal = async (bountyId: string) => {
    if (!token) return navigate.push(returnHref("/login"));
    try {
      const res = await axiosInstance.get("/api/recipe/mine", { params: { status: "Approved" } });
      setMyRecipes(res.data.recipes);
      setSelectedRecipe("");
      setShowSubmitModal(bountyId);
    } catch (err) {
      toast.error(getErrorMessage(err, t("bounty.loadRecipesFailed")));
    }
  };

  const handleCancel = async (bountyId: string) => {
    if (!await dialog.confirm({ title: t("bounty.cancelTitle"), message: t("bounty.cancelText"), confirmLabel: t("bounty.cancelConfirm"), cancelLabel: t("bounty.keep"), danger: true })) return;
    try {
      const res = await axiosInstance.post("/api/bounty/cancel", { bountyId });
      toast.success(res.data.message);
      fetchBounties();
      refreshUser();
    } catch (err) {
      toast.error(getErrorMessage(err, t("bounty.cancelFailed")));
    }
  };

  const handleCreate = async () => {
    if (!token) return navigate.push(returnHref("/login"));
    try {
      const res = await axiosInstance.post("/api/bounty/create", createData);
      if (res.data.success) {
        toast.success(t("bounty.posted", { points: createData.rewardPoints }));
        setShowCreateModal(false);
        setCreateData({ title: "", description: "", rewardPoints: 10 });
        fetchBounties();
        refreshUser();
      } else {
        toast.error(res.data.message);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, t("bounty.createFailed")));
    }
  };

  const handleSubmitRecipe = async () => {
    if (!token) return navigate.push(returnHref("/login"));
    if (!selectedRecipe) return toast.error(t("bounty.selectRecipe"));
    try {
      const res = await axiosInstance.post("/api/bounty/submit", {
        bountyId: showSubmitModal,
        recipeId: selectedRecipe
      });
      if (res.data.success) {
        toast.success(t("bounty.submitted"));
        setShowSubmitModal(null);
        fetchBounties();
      } else {
        toast.error(res.data.message);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, t("bounty.submitFailed")));
    }
  };

  const handleAccept = async (bountyId: string, submissionId: string) => {
    if (!token) return navigate.push(returnHref("/login"));
    try {
      const res = await axiosInstance.post("/api/bounty/accept", {
        bountyId, submissionId
      });
      if (res.data.success) {
        toast.success(t("bounty.acceptedToast"));
        fetchBounties();
      } else {
        toast.error(res.data.message);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, t("bounty.acceptFailed")));
    }
  };

  if (loading) return <div className="page page-medium"><div className="skeleton h-64 rounded-2xl" /></div>;

  const STATUS_BADGE = { Open: "badge-green", Fulfilled: "badge-blue", Cancelled: "badge-gray" } as const;

  return (
    <div className="page page-medium">
      <PageHeader
        eyebrow={t("bounty.eyebrow")}
        title={t("bounty.title")}
        description={<>{t("bounty.intro")}{user && <span className="block mt-1 font-semibold text-orange-700">{t("bounty.youHave", { points: user.points })}</span>}</>}
        actions={<button onClick={() => token ? setShowCreateModal(true) : navigate.push(returnHref("/login"))} className="btn-primary"><Plus className="w-5 h-5" aria-hidden />{t("bounty.ask")}</button>}
      />

      {bounties.length === 0 ? (
        <EmptyState icon={Trophy} title={t("bounty.noneTitle")} description={t("bounty.noneText")} />
      ) : (
        <div className="space-y-4">
          {bounties.map(bounty => {
            const mine = bounty.requester?._id === userId;
            return (
              <article key={bounty._id} className="panel p-4 sm:p-6">
                <div className="flex flex-wrap justify-between items-start gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-stone-900">{bounty.title}</h2>
                    <p className="text-sm text-gray-500">{t("bounty.askedBy", { name: mine ? t("bounty.you") : bounty.requester?.name || "" })}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="badge badge-orange"><Coins className="w-4 h-4" aria-hidden />{t("bounty.points", { points: bounty.rewardPoints })}</span>
                    <span className={`badge ${STATUS_BADGE[bounty.status]}`}>{t(`bounty.status.${bounty.status}`)}</span>
                  </div>
                </div>
                <p className="text-stone-700 mt-3">{bounty.description}</p>

                <div className="mt-5 pt-4 border-t border-stone-100">
                  <h3 className="font-semibold text-stone-900 mb-3">{t("bounty.submissions", { count: bounty.submissions?.length || 0 })}</h3>
                  <ul className="space-y-2">
                    {bounty.submissions?.map((sub) => (
                      <li key={sub._id} className={`flex flex-wrap justify-between items-center gap-3 p-3 rounded-xl border ${sub.status === 'Accepted' ? 'bg-green-50 border-green-200' : 'bg-stone-50 border-stone-200'}`}>
                        <div className="flex items-center gap-3 min-w-0">
                          <SafeImage src={sub.recipe?.images?.[0]} className="w-11 h-11 rounded-lg object-cover flex-shrink-0" fallbackIcon={ChefHat} />
                          <div className="min-w-0">
                            <Link href={`/recipe/${sub.recipe?._id}`} className="font-semibold text-stone-900 hover:text-orange-700 truncate block">{sub.recipe ? content.title(sub.recipe) : ""}</Link>
                            <p className="text-sm text-gray-500">{t("bounty.by", { name: sub.submittedBy?.name || "" })}</p>
                          </div>
                        </div>
                        {sub.status === 'Accepted' && <span className="badge badge-green"><Check className="w-4 h-4" aria-hidden />{t("bounty.accepted")}</span>}
                        {bounty.status === 'Open' && mine && (
                          <button onClick={() => handleAccept(bounty._id, sub._id)} className="btn-primary btn-sm">{t("bounty.acceptPay")}</button>
                        )}
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap gap-3 mt-3">
                    {bounty.status === 'Open' && !mine && (
                      <button onClick={() => openSubmitModal(bounty._id)} className="btn-outline btn-sm"><Send className="w-4 h-4" aria-hidden />{t("bounty.submitMine")}</button>
                    )}
                    {bounty.status === 'Open' && mine && (
                      <button onClick={() => handleCancel(bounty._id)} className="btn-danger btn-sm">{t("bounty.cancelRefund")}</button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <Modal
          title={t("bounty.createTitle")}
          description={t("bounty.createText")}
          onClose={() => setShowCreateModal(false)}
          footer={<>
            <button onClick={() => setShowCreateModal(false)} className="btn-secondary">{t("common.cancel")}</button>
            <button onClick={handleCreate} className="btn-primary">{t("bounty.post")}</button>
          </>}
        >
          <div className="space-y-4">
            <label className="block">
              <span className="field-label">{t("bounty.what")}</span>
              <input type="text" className="input-field" value={createData.title} onChange={e => setCreateData({ ...createData, title: e.target.value })} placeholder={t("bounty.whatPlaceholder")} />
            </label>
            <label className="block">
              <span className="field-label">{t("bounty.details")}</span>
              <textarea rows={3} className="input-field resize-none" value={createData.description} onChange={e => setCreateData({ ...createData, description: e.target.value })} placeholder={t("bounty.detailsPlaceholder")} />
            </label>
            <label className="block">
              <span className="field-label">{t("bounty.reward")}</span>
              <input type="number" min="1" className="input-field" value={createData.rewardPoints} onChange={e => setCreateData({ ...createData, rewardPoints: Number(e.target.value) })} />
              {user && <span className="field-hint block">{t("bounty.youHave", { points: user.points })}</span>}
            </label>
          </div>
        </Modal>
      )}

      {showSubmitModal && (
        <Modal
          title={t("bounty.submitTitle")}
          description={t("bounty.submitText")}
          onClose={() => setShowSubmitModal(null)}
          footer={<>
            <button onClick={() => setShowSubmitModal(null)} className="btn-secondary">{t("common.cancel")}</button>
            <button onClick={handleSubmitRecipe} disabled={!selectedRecipe} className="btn-primary">{t("bounty.submit")}</button>
          </>}
        >
          {myRecipes.length === 0 ? (
            <p className="text-gray-500">{t("bounty.noApproved")} <Link href="/recipe/upload" className="font-semibold text-orange-700 hover:underline">{t("bounty.shareOne")}</Link> {t("bounty.noApprovedEnd")}</p>
          ) : (
            <label className="block">
              <span className="field-label">{t("bounty.yourRecipe")}</span>
              <select className="input-field" value={selectedRecipe} onChange={e => setSelectedRecipe(e.target.value)}>
                <option value="">{t("bounty.chooseRecipe")}</option>
                {myRecipes.map(r => <option key={r._id} value={r._id}>{content.title(r)}</option>)}
              </select>
            </label>
          )}
        </Modal>
      )}
    </div>
  );
}
