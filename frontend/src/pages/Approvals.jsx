import { useState, useEffect } from 'react'
import { approvalApi } from '../api/procurementApi'
import toast from 'react-hot-toast'

export default function Approvals() {
  const [approvals, setApprovals] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    approvalApi.list({})
      .then(r => setApprovals(r.data))
      .catch(() => toast.error('Failed to load approvals'))
      .finally(() => setLoading(false))
  }, [])

  const decide = async (id, status) => {
    try {
      await approvalApi.decide(id, { status, remarks: '' })
      toast.success(`Approval ${status}`)
      setApprovals(prev => prev.map(a => a.id === id ? { ...a, status } : a))
      if (status === 'approved') {
        await approvalApi.createPO(
          approvals.find(a => a.id === id)?.quotation?.id
        )
        toast.success('Purchase Order generated!')
      }
    } catch (e) {
      toast.error(e?.response?.data?.detail || 'Action failed')
    }
  }

  if (loading) return <div className="p-8 text-center">Loading approvals...</div>

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Approvals</h1>
      {approvals.length === 0 && <p className="text-gray-400">No approvals found.</p>}
      <div className="space-y-4">
        {approvals.map(a => (
          <div key={a.id} className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow border border-gray-200 dark:border-gray-700">
            <div className="flex justify-between items-start">
              <div>
                <p className="font-semibold">Approval #{a.id}</p>
                <p className="text-sm text-gray-500">
                  Quotation #{a.quotation_id} — Vendor: {a.quotation?.vendor?.company_name || '—'}
                </p>
                <p className="text-sm mt-1">
                  Status: <span className={`font-bold ${a.status === 'approved' ? 'text-green-500' : a.status === 'rejected' ? 'text-red-500' : 'text-yellow-500'}`}>{a.status}</span>
                </p>
              </div>
              {a.status === 'pending' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => decide(a.id, 'approved')}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700"
                  >
                    Approve & Generate PO
                  </button>
                  <button
                    onClick={() => decide(a.id, 'rejected')}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}