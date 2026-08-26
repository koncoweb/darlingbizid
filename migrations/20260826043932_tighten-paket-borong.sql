-- Paket borong (pedagang menetap): tautkan pesanan ke paket, kuota porsi atomik, batal pembeli.

ALTER TABLE public.pesanan_darmaji
  ADD COLUMN IF NOT EXISTS paket_id uuid REFERENCES public.paket_borong_gerobak(id),
  ADD COLUMN IF NOT EXISTS qty integer,
  ADD COLUMN IF NOT EXISTS metode_bayar text NOT NULL DEFAULT 'tunai';

ALTER TABLE public.pesanan_darmaji
  DROP CONSTRAINT IF EXISTS pesanan_qty_positive;
ALTER TABLE public.pesanan_darmaji
  ADD CONSTRAINT pesanan_qty_positive CHECK (qty IS NULL OR qty > 0);

ALTER TABLE public.pesanan_darmaji
  DROP CONSTRAINT IF EXISTS pesanan_metode_bayar_known;
ALTER TABLE public.pesanan_darmaji
  ADD CONSTRAINT pesanan_metode_bayar_known CHECK (metode_bayar IN ('tunai', 'qris'));

ALTER TABLE public.paket_borong_gerobak
  DROP CONSTRAINT IF EXISTS paket_terambil_bounds;
ALTER TABLE public.paket_borong_gerobak
  ADD CONSTRAINT paket_terambil_bounds CHECK (terambil >= 0 AND terambil <= total_porsi);

CREATE INDEX IF NOT EXISTS pesanan_darmaji_paket_id_idx ON public.pesanan_darmaji (paket_id);
CREATE INDEX IF NOT EXISTS pesanan_darmaji_pembeli_id_idx ON public.pesanan_darmaji (pembeli_id);

CREATE OR REPLACE FUNCTION public.ikut_paket_borong(
  p_paket_id uuid,
  p_qty integer,
  p_catatan text DEFAULT ''
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  uid uuid := auth.uid();
  v_paket public.paket_borong_gerobak%ROWTYPE;
  v_jenis text;
  v_order_id uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Masuk dulu untuk ikut patungan';
  END IF;
  IF p_qty IS NULL OR p_qty < 1 THEN
    RAISE EXCEPTION 'Jumlah porsi minimal 1';
  END IF;

  SELECT * INTO v_paket
  FROM public.paket_borong_gerobak
  WHERE id = p_paket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Paket tidak ditemukan';
  END IF;

  SELECT jenis INTO v_jenis
  FROM public.pedagang
  WHERE id = v_paket.pedagang_id;

  IF v_jenis IS DISTINCT FROM 'menetap' THEN
    RAISE EXCEPTION 'Paket borong hanya untuk pedagang menetap';
  END IF;

  IF v_paket.terambil + p_qty > v_paket.total_porsi THEN
    RAISE EXCEPTION 'Porsi tersisa tidak cukup';
  END IF;

  INSERT INTO public.pesanan_darmaji (
    pembeli_id,
    lokasi_id,
    pedagang_id,
    paket_id,
    qty,
    total_harga,
    status,
    catatan,
    metode_bayar
  )
  VALUES (
    uid,
    v_paket.lokasi_id,
    v_paket.pedagang_id,
    v_paket.id,
    p_qty,
    p_qty * v_paket.harga_per_porsi,
    'pending',
    COALESCE(
      NULLIF(btrim(COALESCE(p_catatan, '')), ''),
      'Ikut ' || v_paket.judul || ' x' || p_qty::text
    ),
    'tunai'
  )
  RETURNING id INTO v_order_id;

  INSERT INTO public.item_pesanan (pesanan_id, menu_id, qty, harga_satuan)
  SELECT
    v_order_id,
    pm.menu_id,
    COALESCE(pm.qty, 1) * p_qty,
    COALESCE(m.harga, 0)
  FROM public.paket_borong_menu pm
  LEFT JOIN public.menu m ON m.id = pm.menu_id
  WHERE pm.paket_id = v_paket.id;

  UPDATE public.paket_borong_gerobak
  SET terambil = terambil + p_qty
  WHERE id = v_paket.id;

  RETURN v_order_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.batal_pesanan_borong(p_pesanan_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  uid uuid := auth.uid();
  v_order public.pesanan_darmaji%ROWTYPE;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Masuk dulu';
  END IF;

  SELECT * INTO v_order
  FROM public.pesanan_darmaji
  WHERE id = p_pesanan_id
  FOR UPDATE;

  IF NOT FOUND OR v_order.pembeli_id IS DISTINCT FROM uid THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan';
  END IF;

  IF lower(v_order.status) IS DISTINCT FROM 'pending' THEN
    RAISE EXCEPTION 'Pesanan ini sudah tidak bisa dibatalin';
  END IF;

  UPDATE public.pesanan_darmaji
  SET status = 'batal'
  WHERE id = v_order.id;

  IF v_order.paket_id IS NOT NULL AND COALESCE(v_order.qty, 0) > 0 THEN
    UPDATE public.paket_borong_gerobak
    SET terambil = GREATEST(0, terambil - v_order.qty)
    WHERE id = v_order.paket_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.ikut_paket_borong(uuid, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.batal_pesanan_borong(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.ikut_paket_borong(uuid, integer, text) FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.batal_pesanan_borong(uuid) FROM anon, public;
