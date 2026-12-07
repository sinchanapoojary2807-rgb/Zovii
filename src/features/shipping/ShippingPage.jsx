import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { shippingService } from '../../services/shippingService';
import { useToast } from '../../app/providers/ToastProvider';
import { PageHeader } from '../../components/layout/PageHeader';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/tables/DataTable';
import { Modal } from '../../components/feedback/ModalDrawer';
import { Checkbox, FormField, Input, Select } from '../../components/forms/FormControls';
import { formatCurrency, formatDate } from '../../utils/formatters';

export function ShippingPage() {
  const { addToast } = useToast();
  const [tab, setTab] = useState('zones');
  const [data, setData] = useState({ zones: [], rules: [], shipments: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [zoneOpen, setZoneOpen] = useState(false);
  const [editingZone, setEditingZone] = useState(null);
  const [zoneForm, setZoneForm] = useState({ name: '', code: '', statesText: '', pinsText: '', is_cod_available: false, is_active: true });

  const [ruleOpen, setRuleOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [ruleForm, setRuleForm] = useState({
    shipping_zone_id: '',
    delivery_method: 'standard',
    charge_amount: '',
    free_shipping_threshold: '',
    max_weight_grams: '',
    estimated_min_days: '',
    estimated_max_days: '',
    is_taxable: false,
    sac_code: '',
    is_active: false,
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await shippingService.listAll());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openZoneModal = (z = null) => {
    setEditingZone(z);
    setZoneForm(
      z
        ? {
            name: z.name,
            code: z.code,
            statesText: (z.states || []).join(', '),
            pinsText: (z.pin_code_prefixes || []).join(', '),
            is_cod_available: Boolean(z.is_cod_available),
            is_active: Boolean(z.is_active),
          }
        : { name: '', code: '', statesText: '', pinsText: '', is_cod_available: false, is_active: true }
    );
    setZoneOpen(true);
  };

  const openRuleModal = (r = null) => {
    setEditingRule(r);
    setRuleForm(
      r
        ? {
            shipping_zone_id: r.shipping_zone_id,
            delivery_method: r.delivery_method,
            charge_amount: r.charge_amount ?? '',
            free_shipping_threshold: r.free_shipping_threshold ?? '',
            max_weight_grams: r.max_weight_grams ?? '',
            estimated_min_days: r.estimated_min_days ?? '',
            estimated_max_days: r.estimated_max_days ?? '',
            is_taxable: Boolean(r.is_taxable),
            sac_code: r.sac_code || '',
            is_active: Boolean(r.is_active),
          }
        : {
            shipping_zone_id: data.zones[0]?.id || '',
            delivery_method: 'standard',
            charge_amount: '',
            free_shipping_threshold: '',
            max_weight_grams: '',
            estimated_min_days: '',
            estimated_max_days: '',
            is_taxable: false,
            sac_code: '',
            is_active: false,
          }
    );
    setRuleOpen(true);
  };

  const handleSaveZone = async (e) => {
    e.preventDefault();
    if (!zoneForm.name.trim() || !zoneForm.code.trim()) return;
    setSaving(true);
    try {
      await shippingService.saveZone({
        ...(editingZone ? { id: editingZone.id } : {}),
        name: zoneForm.name.trim(),
        code: zoneForm.code.trim().toUpperCase(),
        states: zoneForm.statesText.split(',').map((s) => s.trim()).filter(Boolean),
        pin_code_prefixes: zoneForm.pinsText.split(',').map((s) => s.trim()).filter(Boolean),
        is_cod_available: zoneForm.is_cod_available,
        is_active: zoneForm.is_active,
      });
      addToast({ type: 'success', title: 'Shipping zone saved' });
      setZoneOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    if (!ruleForm.shipping_zone_id) return;
    setSaving(true);
    try {
      await shippingService.saveRule({
        ...(editingRule ? { id: editingRule.id } : {}),
        shipping_zone_id: ruleForm.shipping_zone_id,
        delivery_method: ruleForm.delivery_method,
        charge_amount: ruleForm.charge_amount !== '' ? Number(ruleForm.charge_amount) : null,
        free_shipping_threshold: ruleForm.free_shipping_threshold !== '' ? Number(ruleForm.free_shipping_threshold) : null,
        max_weight_grams: ruleForm.max_weight_grams !== '' ? Number(ruleForm.max_weight_grams) : null,
        estimated_min_days: ruleForm.estimated_min_days !== '' ? Number(ruleForm.estimated_min_days) : null,
        estimated_max_days: ruleForm.estimated_max_days !== '' ? Number(ruleForm.estimated_max_days) : null,
        is_taxable: Boolean(ruleForm.is_taxable),
        sac_code: ruleForm.sac_code.trim() || '',
        is_active: ruleForm.is_active,
      });
      addToast({ type: 'success', title: 'Shipping rule saved' });
      setRuleOpen(false);
      load();
    } catch (err) {
      addToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Shipping & Fulfilment"
        subtitle="Configure India shipping zones, PIN prefixes, rate rules, and track recorded order shipments."
        breadcrumbs={[{ label: 'Operations' }, { label: 'Shipping' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => openZoneModal(null)}>
              <Plus className="h-4 w-4" /> New Zone
            </Button>
            <Button onClick={() => openRuleModal(null)} disabled={!data.zones.length}>
              <Plus className="h-4 w-4" /> New Shipping Rule
            </Button>
          </div>
        }
      />

      <div className="flex gap-2">
        <Button size="sm" variant={tab === 'zones' ? 'primary' : 'secondary'} onClick={() => setTab('zones')}>
          Zones &amp; Rate Rules
        </Button>
        <Button size="sm" variant={tab === 'shipments' ? 'primary' : 'secondary'} onClick={() => setTab('shipments')}>
          Shipments ({data.shipments.length})
        </Button>
      </div>

      {tab === 'zones' ? (
        <>
          <Card>
            <CardHeader title="Shipping Zones" />
            <DataTable
              loading={loading}
              error={error}
              onRetry={load}
              rows={data.zones}
              emptyTitle="No shipping zones configured"
              emptyDescription="Add approved India PIN-prefix or state zones to enable checkout shipping."
              columns={[
                { key: 'name', label: 'Zone', render: (r) => `${r.name} (${r.code})` },
                { key: 'pins', label: 'PIN Prefixes', render: (r) => (r.pin_code_prefixes?.length ? r.pin_code_prefixes.join(', ') : 'Any') },
                { key: 'states', label: 'States', render: (r) => (r.states?.length ? r.states.join(', ') : 'All') },
                { key: 'cod', label: 'COD', render: (r) => <Badge tone={r.is_cod_available ? 'success' : 'neutral'}>{r.is_cod_available ? 'Enabled' : 'Disabled'}</Badge> },
                { key: 'is_active', label: 'Status', render: (r) => <Badge tone={r.is_active ? 'success' : 'neutral'}>{r.is_active ? 'Active' : 'Inactive'}</Badge> },
                { key: 'actions', label: 'Edit', render: (r) => <Button size="sm" variant="ghost" onClick={() => openZoneModal(r)}><Pencil className="h-3.5 w-3.5" /></Button> },
              ]}
            />
          </Card>

          <Card>
            <CardHeader title="Delivery Rate Rules" />
            <DataTable
              loading={loading}
              rows={data.rules}
              emptyTitle="No shipping rules configured"
              columns={[
                { key: 'zone', label: 'Zone', render: (r) => r.shipping_zones?.name || '—' },
                { key: 'delivery_method', label: 'Method' },
                { key: 'charge_amount', label: 'Charge', render: (r) => (r.charge_amount != null ? formatCurrency(r.charge_amount) : 'Unconfigured') },
                { key: 'free', label: 'Free Above', render: (r) => (r.free_shipping_threshold != null ? formatCurrency(r.free_shipping_threshold) : '—') },
                { key: 'weight', label: 'Max Weight', render: (r) => (r.max_weight_grams ? `${r.max_weight_grams}g` : '—') },
                { key: 'eta', label: 'ETA (Days)', render: (r) => (r.estimated_min_days != null ? `${r.estimated_min_days}–${r.estimated_max_days || r.estimated_min_days}` : '—') },
                { key: 'is_active', label: 'Status', render: (r) => <Badge tone={r.is_active ? 'success' : 'neutral'}>{r.is_active ? 'Active' : 'Draft'}</Badge> },
                { key: 'actions', label: 'Edit', render: (r) => <Button size="sm" variant="ghost" onClick={() => openRuleModal(r)}><Pencil className="h-3.5 w-3.5" /></Button> },
              ]}
            />
          </Card>
        </>
      ) : (
        <Card>
          <CardHeader title="Recorded Shipments" subtitle="External courier API tracking awaits Phase 4 integration; tracking fields remain manually auditable." />
          <DataTable
            loading={loading}
            rows={data.shipments}
            emptyTitle="No shipments created yet"
            emptyDescription="Shipments can be added from Admin → Orders once an order is packed or dispatched."
            columns={[
              { key: 'order', label: 'Order #', render: (r) => <span className="font-mono text-xs font-semibold">{r.orders?.order_number || '—'}</span> },
              { key: 'customer', label: 'Customer', render: (r) => r.orders?.customer_name_snapshot || '—' },
              { key: 'carrier', label: 'Courier', render: (r) => r.carrier_name || 'Unassigned' },
              { key: 'tracking', label: 'Tracking #', render: (r) => <span className="font-mono text-xs">{r.tracking_number || 'Pending'}</span> },
              {
                key: 'status',
                label: 'Shipment Status',
                render: (r) => (
                  <Select
                    aria-label="Update shipment status"
                    className="w-36"
                    value={r.status}
                    onChange={async (e) => {
                      await shippingService.updateShipment(r.id, { status: e.target.value });
                      addToast({ type: 'success', title: 'Shipment status updated' });
                      load();
                    }}
                  >
                    <option value="pending">Pending</option>
                    <option value="label_created">Label Created</option>
                    <option value="in_transit">In Transit</option>
                    <option value="out_for_delivery">Out for Delivery</option>
                    <option value="delivered">Delivered</option>
                  </Select>
                ),
              },
              { key: 'created_at', label: 'Created', render: (r) => formatDate(r.created_at) },
            ]}
          />
        </Card>
      )}

      <Modal open={zoneOpen} onClose={() => setZoneOpen(false)} title={editingZone ? `Edit Zone: ${editingZone.code}` : 'Create Shipping Zone'} footer={<><Button variant="secondary" onClick={() => setZoneOpen(false)}>Cancel</Button><Button type="submit" form="zone-form" loading={saving}>Save Zone</Button></>}>
        <form id="zone-form" onSubmit={handleSaveZone} className="space-y-3">
          <FormField label="Zone Name" id="zn-name" required><Input id="zn-name" value={zoneForm.name} onChange={(e) => setZoneForm((f) => ({ ...f, name: e.target.value }))} placeholder="South India Metro" /></FormField>
          <FormField label="Zone Code" id="zn-code" required><Input id="zn-code" value={zoneForm.code} onChange={(e) => setZoneForm((f) => ({ ...f, code: e.target.value }))} placeholder="SOUTH-METRO" /></FormField>
          <FormField label="States (comma-separated)" id="zn-states"><Input id="zn-states" value={zoneForm.statesText} onChange={(e) => setZoneForm((f) => ({ ...f, statesText: e.target.value }))} placeholder="Karnataka, Tamil Nadu, Telangana" /></FormField>
          <FormField label="PIN Code Prefixes (comma-separated)" id="zn-pins"><Input id="zn-pins" value={zoneForm.pinsText} onChange={(e) => setZoneForm((f) => ({ ...f, pinsText: e.target.value }))} placeholder="560, 600, 500" /></FormField>
          <Checkbox id="zn-cod" label="COD available in this zone" checked={zoneForm.is_cod_available} onChange={(e) => setZoneForm((f) => ({ ...f, is_cod_available: e.target.checked }))} />
          <Checkbox id="zn-act" label="Active" checked={zoneForm.is_active} onChange={(e) => setZoneForm((f) => ({ ...f, is_active: e.target.checked }))} />
        </form>
      </Modal>

      <Modal open={ruleOpen} onClose={() => setRuleOpen(false)} title={editingRule ? 'Edit Shipping Rule' : 'Create Shipping Rule'} footer={<><Button variant="secondary" onClick={() => setRuleOpen(false)}>Cancel</Button><Button type="submit" form="rule-form" loading={saving}>Save Rule</Button></>}>
        <form id="rule-form" onSubmit={handleSaveRule} className="space-y-3">
          <FormField label="Shipping Zone" id="sr-zone" required>
            <Select id="sr-zone" value={ruleForm.shipping_zone_id} onChange={(e) => setRuleForm((f) => ({ ...f, shipping_zone_id: e.target.value }))}>
              {data.zones.map((z) => <option key={z.id} value={z.id}>{z.name} ({z.code})</option>)}
            </Select>
          </FormField>
          <FormField label="Delivery Method" id="sr-method">
            <Select id="sr-method" value={ruleForm.delivery_method} onChange={(e) => setRuleForm((f) => ({ ...f, delivery_method: e.target.value }))}>
              <option value="standard">Standard</option>
              <option value="express">Express</option>
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Charge Amount (₹)" id="sr-chg"><Input id="sr-chg" type="number" step="0.01" value={ruleForm.charge_amount} onChange={(e) => setRuleForm((f) => ({ ...f, charge_amount: e.target.value }))} /></FormField>
            <FormField label="Free Threshold (₹)" id="sr-free"><Input id="sr-free" type="number" step="0.01" value={ruleForm.free_shipping_threshold} onChange={(e) => setRuleForm((f) => ({ ...f, free_shipping_threshold: e.target.value }))} /></FormField>
            <FormField label="Max Weight (grams)" id="sr-wt"><Input id="sr-wt" type="number" value={ruleForm.max_weight_grams} onChange={(e) => setRuleForm((f) => ({ ...f, max_weight_grams: e.target.value }))} /></FormField>
            <FormField label="Min Days" id="sr-min"><Input id="sr-min" type="number" value={ruleForm.estimated_min_days} onChange={(e) => setRuleForm((f) => ({ ...f, estimated_min_days: e.target.value }))} /></FormField>
            <FormField label="Max Days" id="sr-max"><Input id="sr-max" type="number" value={ruleForm.estimated_max_days} onChange={(e) => setRuleForm((f) => ({ ...f, estimated_max_days: e.target.value }))} /></FormField>
            <FormField label="SAC Code (If Taxable)" id="sr-sac"><Input id="sr-sac" value={ruleForm.sac_code} onChange={(e) => setRuleForm((f) => ({ ...f, sac_code: e.target.value }))} placeholder="e.g. 996812" /></FormField>
          </div>
          <Checkbox id="sr-taxable" label="Shipping charges are GST-taxable (per Tax Config)" checked={ruleForm.is_taxable} onChange={(e) => setRuleForm((f) => ({ ...f, is_taxable: e.target.checked }))} />
          <Checkbox id="sr-act" label="Activate shipping rule" checked={ruleForm.is_active} onChange={(e) => setRuleForm((f) => ({ ...f, is_active: e.target.checked }))} />
        </form>
      </Modal>
    </div>
  );
}
