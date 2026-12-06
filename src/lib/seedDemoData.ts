import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { addDaysIso, computeSlotIndices, getTodayIso } from './bookingUtils';

export const DEMO_IMAGES = {
  microscope: '/src/assets/images/equip_microscope_1796558246637.jpg',
  centrifuge: '/src/assets/images/equip_centrifuge_1796558245987.jpg',
  spectrophotometer: '/src/assets/images/equip_spectrophotometer_1796558247636.jpg',
  pcr: '/src/assets/images/equip_pcr_1796558247574.jpg',
  oscilloscope: '/src/assets/images/equip_oscilloscope_1796558248828.jpg',
  printer3d: '/src/assets/images/equip_3d_printer_1796561610423.jpg',
  balance: '/src/assets/images/equip_balance_1796561610194.jpg',
  utm: '/src/assets/images/equip_utm_1796561610953.jpg',
};

export async function isDemoSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'meta', 'demoState'));
    return snap.exists() && snap.data()?.demoSeeded === true;
  } catch {
    return false;
  }
}

async function purgeExistingDemoDocs(adminUid: string): Promise<void> {
  const collectionsToClean = [
    'equipment',
    'bookings',
    'maintenanceRecords',
    'waitlists',
    'users',
  ];

  const deleteBatch = writeBatch(db);
  let deleteCount = 0;

  for (const colName of collectionsToClean) {
    const snap = await getDocs(
      query(collection(db, colName), where('isDemo', '==', true), limit(100))
    );
    for (const d of snap.docs) {
      deleteBatch.delete(d.ref);
      deleteCount += 1;
    }
  }

  // Notifications allow list requires resource.data.userId == request.auth.uid
  const notifSnap = await getDocs(
    query(collection(db, 'notifications'), where('userId', '==', adminUid), limit(100))
  );
  for (const d of notifSnap.docs) {
    if (d.data().isDemo === true) {
      deleteBatch.delete(d.ref);
      deleteCount += 1;
    }
  }

  const slotSnap = await getDocs(query(collection(db, 'bookingSlots'), limit(200)));
  for (const s of slotSnap.docs) {
    const bookingId = String(s.data().bookingId || '');
    if (bookingId.startsWith('demo_')) {
      deleteBatch.delete(s.ref);
      deleteCount += 1;
    }
  }

  if (deleteCount > 0) {
    await deleteBatch.commit();
  }
}

export async function seedDemoDataset(adminUid: string): Promise<{ seeded: boolean; count: number }> {
  const today = getTodayIso();
  const tomorrow = addDaysIso(today, 1);
  const yesterday = addDaysIso(today, -1);
  const twoDaysAgo = addDaysIso(today, -2);
  const threeDaysOut = addDaysIso(today, 3);
  let stepPath = 'demoSeed:purge';

  try {
    // Ensure any partial/stale demo records are removed so all writes are valid creates
    await purgeExistingDemoDocs(adminUid);

    stepPath = 'demoSeed:batch1';
    // Batch 1: Create demo users and equipment first so firestore.rules exists(/equipment/...) succeeds for Batch 2
    const batch1 = writeBatch(db);

    const demoUsers = [
      {
        id: 'demo_researcher_maya',
        uid: 'demo_researcher_maya',
        displayName: 'Dr. Maya Lin',
        email: 'maya.lin@university-lab.edu',
        department: 'Cellular & Molecular Bioengineering',
        role: 'researcher',
        requestedRole: 'researcher',
        isActive: true,
        isDemo: true,
      },
      {
        id: 'demo_researcher_elena',
        uid: 'demo_researcher_elena',
        email: 'elena.rostova@university-lab.edu',
        displayName: 'Elena Rostova',
        department: 'Materials Science & Photonics',
        role: 'researcher',
        requestedRole: 'researcher',
        isActive: true,
        isDemo: true,
      },
      {
        id: 'demo_tech_marcus',
        uid: 'demo_tech_marcus',
        displayName: 'Marcus Vance',
        email: 'marcus.vance@university-lab.edu',
        department: 'Core Instrumentation Engineering',
        role: 'technician',
        requestedRole: 'technician',
        isActive: true,
        isDemo: true,
      },
    ];

    for (const u of demoUsers) {
      batch1.set(doc(db, 'users', u.id), {
        uid: u.uid,
        displayName: u.displayName,
        email: u.email,
        department: u.department,
        role: u.role,
        requestedRole: u.requestedRole,
        isActive: u.isActive,
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const demoEquipment = [
      {
        id: 'eq_digital_microscope',
        equipmentCode: 'LAB-MIC-001',
        name: 'Digital Microscope',
        category: 'Imaging & Microscopy',
        description:
          'Motorized confocal fluorescence and brightfield digital microscope with sCMOS high-resolution imaging sensor for live-cell and fixed-slide morphology.',
        location: 'Bio-Imaging Suite B-204',
        status: 'Available',
        operatingInstructions:
          '1. Power on laser illumination module 10 minutes before acquisition. 2. Clean immersion objective with lens paper only. 3. Save raw TIFF stacks to network scratch drive and clear stage.',
        specs: 'Magnification: 10x–100x Plan-Apo · Sensor: 16-bit sCMOS 4.2 MP · Excitation: 405/488/561/640 nm · Stage repeatability: ±0.2 µm',
        minBookingMinutes: 30,
        maxBookingMinutes: 240,
        usageHours: 412,
        maintenanceThresholdHours: 500,
        lastServiceDate: addDaysIso(today, -65),
        nextServiceDate: addDaysIso(today, 25),
        imageUrl: DEMO_IMAGES.microscope,
      },
      {
        id: 'eq_centrifuge',
        equipmentCode: 'LAB-CEN-002',
        name: 'Centrifuge Machine',
        category: 'Separation & Prep',
        description:
          'High-speed refrigerated benchtop centrifuge supporting 1.5 mL microtubes through 250 mL conical rotors with imbalance protection.',
        location: 'Wet Lab Core A-112',
        status: 'Available',
        operatingInstructions:
          '1. Balance opposing rotor tubes within ±0.05 g. 2. Verify rotor lid lock before closing chamber. 3. Pre-cool to 4 °C for protein/nucleic acid isolation runs.',
        specs: 'Max Speed: 21,000 RPM (30,279 × g) · Temp Range: -10 °C to +40 °C · Capacity: 4 × 250 mL or 24 × 1.5 mL',
        minBookingMinutes: 30,
        maxBookingMinutes: 180,
        usageHours: 528,
        maintenanceThresholdHours: 500,
        lastServiceDate: addDaysIso(today, -172),
        nextServiceDate: addDaysIso(today, 2),
        imageUrl: DEMO_IMAGES.centrifuge,
      },
      {
        id: 'eq_spectrophotometer',
        equipmentCode: 'LAB-SPC-003',
        name: 'Spectrophotometer',
        category: 'Spectroscopy & Optics',
        description:
          'Double-beam UV-Vis scanning spectrophotometer for nucleic acid purity, enzyme kinetics, and optical absorbance spectra.',
        location: 'Analytical Chemistry C-301',
        status: 'Available',
        operatingInstructions:
          '1. Run baseline blank with matched quartz cuvettes. 2. Wipe optical faces with lint-free tissue. 3. Flush flow cell with DI water immediately after acidic buffers.',
        specs: 'Wavelength: 190–1100 nm · Spectral Bandwidth: 1.0 nm · Photometric Accuracy: ±0.002 Abs · Dual Si-photodiode',
        minBookingMinutes: 30,
        maxBookingMinutes: 180,
        usageHours: 284,
        maintenanceThresholdHours: 450,
        lastServiceDate: addDaysIso(today, -40),
        nextServiceDate: addDaysIso(today, 80),
        imageUrl: DEMO_IMAGES.spectrophotometer,
      },
      {
        id: 'eq_3d_printer',
        equipmentCode: 'LAB-ADD-004',
        name: '3D Printer',
        category: 'Additive Manufacturing',
        description:
          'High-resolution SLA/DLP photopolymer and dual-extrusion engineering printer for microfluidic manifolds and custom optical mounts.',
        location: 'Rapid Prototyping Bay D-105',
        status: 'In Use',
        operatingInstructions:
          '1. Inspect build plate leveling and resin vat optical film. 2. Wear nitrile gloves during IPA wash and UV post-cure. 3. Filter unused resin through 190 µm mesh.',
        specs: 'XY Resolution: 25 µm · Layer Thickness: 25–100 µm · Build Volume: 200 × 125 × 210 mm · Materials: BioMed Clear, Tough 2000, PEEK',
        minBookingMinutes: 60,
        maxBookingMinutes: 480,
        usageHours: 390,
        maintenanceThresholdHours: 450,
        lastServiceDate: addDaysIso(today, -55),
        nextServiceDate: addDaysIso(today, 35),
        imageUrl: DEMO_IMAGES.printer3d,
      },
      {
        id: 'eq_pcr_machine',
        equipmentCode: 'LAB-PCR-005',
        name: 'PCR Machine',
        category: 'Molecular Biology',
        description:
          '96-well gradient real-time quantitative thermal cycler (qPCR) with 5-channel optical detection for gene expression and CRISPR screening.',
        location: 'Genomics Suite B-210',
        status: 'Available',
        operatingInstructions:
          '1. Seal 96-well plates with optical adhesive film using roller. 2. Confirm ROX/SYBR filter profile in protocol. 3. Remove plate promptly upon 4 °C hold completion.',
        specs: 'Block: 96-well 0.2 mL · Ramp Rate: 6.0 °C/sec · Channels: 5-plex FAM/VIC/ROX/Cy5 · Thermal Uniformity: ±0.15 °C',
        minBookingMinutes: 30,
        maxBookingMinutes: 240,
        usageHours: 345,
        maintenanceThresholdHours: 600,
        lastServiceDate: addDaysIso(today, -30),
        nextServiceDate: addDaysIso(today, 90),
        imageUrl: DEMO_IMAGES.pcr,
      },
      {
        id: 'eq_analytical_balance',
        equipmentCode: 'LAB-BAL-006',
        name: 'Analytical Balance',
        category: 'Metrology & Analytical',
        description:
          'Ultra-micro analytical balance on marble anti-vibration plinth with automatic internal calibration and anti-static ionizer.',
        location: 'Metrology Room C-304',
        status: 'Available',
        operatingInstructions:
          '1. Verify spirit level bubble is centered before taring. 2. Keep draft shield doors closed during stabilization. 3. Brush weigh pan clean after powder transfer.',
        specs: 'Readability: 0.01 mg (10 µg) · Max Capacity: 220 g · Repeatability: 0.015 mg · Stabilization: < 2.5 s',
        minBookingMinutes: 15,
        maxBookingMinutes: 120,
        usageHours: 192,
        maintenanceThresholdHours: 500,
        lastServiceDate: addDaysIso(today, -20),
        nextServiceDate: addDaysIso(today, 100),
        imageUrl: DEMO_IMAGES.balance,
      },
      {
        id: 'eq_oscilloscope',
        equipmentCode: 'LAB-OSC-007',
        name: 'Oscilloscope',
        category: 'Electronics & Signal',
        description:
          '4-channel 1 GHz mixed-signal digital storage oscilloscope with protocol decoding and differential high-voltage probes.',
        location: 'Photonics & Electronics E-118',
        status: 'Available',
        operatingInstructions:
          '1. Connect ESD wrist strap before probing exposed PCBs. 2. Verify probe attenuation setting (10× / 1×) matches channel config. 3. Store probes coiled in rack.',
        specs: 'Bandwidth: 1 GHz · Sample Rate: 5 GSa/s · Channels: 4 Analog + 16 Digital · Memory Depth: 100 Mpts',
        minBookingMinutes: 30,
        maxBookingMinutes: 240,
        usageHours: 260,
        maintenanceThresholdHours: 600,
        lastServiceDate: addDaysIso(today, -90),
        nextServiceDate: addDaysIso(today, 90),
        imageUrl: DEMO_IMAGES.oscilloscope,
      },
      {
        id: 'eq_utm',
        equipmentCode: 'LAB-UTM-008',
        name: 'Universal Testing Machine',
        category: 'Materials Testing',
        description:
          'Dual-column electromechanical tensile, compression, and 3-point flexural testing frame with video extensometer.',
        location: 'Mechanics Lab D-120',
        status: 'Under Maintenance',
        operatingInstructions:
          '1. Install safety polycarbonate shield before tensile fracture runs. 2. Zero load cell prior to gripping specimen. 3. Do not exceed 50 kN rated cell capacity.',
        specs: 'Load Capacity: 50 kN · Crosshead Speed: 0.001–1000 mm/min · Force Accuracy: ±0.5% Class 0.5 · Video Extensometer',
        minBookingMinutes: 60,
        maxBookingMinutes: 300,
        usageHours: 615,
        maintenanceThresholdHours: 600,
        lastServiceDate: addDaysIso(today, -190),
        nextServiceDate: tomorrow,
        imageUrl: DEMO_IMAGES.utm,
      },
    ];

    for (const eq of demoEquipment) {
      const { id, ...eqPayload } = eq;
      batch1.set(doc(db, 'equipment', id), {
        ...eqPayload,
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch1.commit();

    stepPath = 'demoSeed:batch2';
    // Batch 2: Bookings, bookingSlots, maintenanceRecords, waitlists, notifications, and sentinel doc
    const batch2 = writeBatch(db);

    const demoBookings = [
      {
        id: 'demo_bk_1',
        equipmentId: 'eq_digital_microscope',
        equipmentName: 'Digital Microscope',
        userId: 'demo_researcher_maya',
        userName: 'Dr. Maya Lin',
        date: today,
        startTime: '09:00',
        endTime: '11:00',
        startMinutes: 540,
        endMinutes: 660,
        purpose: 'GFP-tagged actin filament live-cell fluorescence z-stack imaging (Passage 4 HeLa).',
        status: 'Approved',
        rejectionReason: '',
        reviewedBy: adminUid,
      },
      {
        id: 'demo_bk_2',
        equipmentId: 'eq_digital_microscope',
        equipmentName: 'Digital Microscope',
        userId: 'demo_researcher_elena',
        userName: 'Elena Rostova',
        date: today,
        startTime: '13:30',
        endTime: '15:30',
        startMinutes: 810,
        endMinutes: 930,
        purpose: 'Microfluidic PDMS channel bonding inspection at 20x brightfield.',
        status: 'Pending',
        rejectionReason: '',
        reviewedBy: '',
      },
      {
        id: 'demo_bk_3',
        equipmentId: 'eq_pcr_machine',
        equipmentName: 'PCR Machine',
        userId: 'demo_researcher_maya',
        userName: 'Dr. Maya Lin',
        date: today,
        startTime: '10:00',
        endTime: '12:00',
        startMinutes: 600,
        endMinutes: 720,
        purpose: 'SYBR Green RT-qPCR validation of CRISPR knockdown efficiency (96-well plate).',
        status: 'Approved',
        rejectionReason: '',
        reviewedBy: adminUid,
      },
      {
        id: 'demo_bk_4',
        equipmentId: 'eq_spectrophotometer',
        equipmentName: 'Spectrophotometer',
        userId: 'demo_researcher_elena',
        userName: 'Elena Rostova',
        date: tomorrow,
        startTime: '10:00',
        endTime: '11:30',
        startMinutes: 600,
        endMinutes: 690,
        purpose: 'UV-Vis absorbance sweep (220–750 nm) for gold nanoparticle surface plasmon shift.',
        status: 'Pending',
        rejectionReason: '',
        reviewedBy: '',
      },
      {
        id: 'demo_bk_5',
        equipmentId: 'eq_centrifuge',
        equipmentName: 'Centrifuge Machine',
        userId: 'demo_researcher_maya',
        userName: 'Dr. Maya Lin',
        date: yesterday,
        startTime: '14:00',
        endTime: '15:30',
        startMinutes: 840,
        endMinutes: 930,
        purpose: 'Exosome differential ultracentrifugation wash at 4 °C.',
        status: 'Completed',
        rejectionReason: '',
        reviewedBy: adminUid,
      },
      {
        id: 'demo_bk_6',
        equipmentId: 'eq_oscilloscope',
        equipmentName: 'Oscilloscope',
        userId: 'demo_researcher_elena',
        userName: 'Elena Rostova',
        date: twoDaysAgo,
        startTime: '11:00',
        endTime: '13:00',
        startMinutes: 660,
        endMinutes: 780,
        purpose: 'Photodiode transimpedance amplifier step-response rise-time measurement.',
        status: 'Completed',
        rejectionReason: '',
        reviewedBy: adminUid,
      },
      {
        id: 'demo_bk_7',
        equipmentId: 'eq_3d_printer',
        equipmentName: '3D Printer',
        userId: 'demo_researcher_elena',
        userName: 'Elena Rostova',
        date: today,
        startTime: '11:00',
        endTime: '16:00',
        startMinutes: 660,
        endMinutes: 960,
        purpose: 'BioMed Clear SLA print of 8-channel droplet generator manifold.',
        status: 'Approved',
        rejectionReason: '',
        reviewedBy: adminUid,
      },
      {
        id: 'demo_bk_8',
        equipmentId: 'eq_analytical_balance',
        equipmentName: 'Analytical Balance',
        userId: 'demo_researcher_maya',
        userName: 'Dr. Maya Lin',
        date: threeDaysOut,
        startTime: '09:30',
        endTime: '10:30',
        startMinutes: 570,
        endMinutes: 630,
        purpose: 'Sub-milligram reagent formulation for buffer calibration standards.',
        status: 'Pending',
        rejectionReason: '',
        reviewedBy: '',
      },
    ];

    for (const bk of demoBookings) {
      const { id, ...bkPayload } = bk;
      batch2.set(doc(db, 'bookings', id), {
        ...bkPayload,
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (bk.status === 'Approved') {
        const slots = computeSlotIndices(bk.startMinutes, bk.endMinutes);
        for (const s of slots) {
          const slotId = `${bk.equipmentId}_${bk.date}_${s}`;
          batch2.set(doc(db, 'bookingSlots', slotId), {
            equipmentId: bk.equipmentId,
            date: bk.date,
            slotIndex: s,
            bookingId: id,
            createdAt: serverTimestamp(),
          });
        }
      }
    }

    const demoMaintenance = [
      {
        id: 'demo_mnt_1',
        equipmentId: 'eq_utm',
        equipmentName: 'Universal Testing Machine',
        type: 'Calibration',
        severity: 'High',
        title: '50 kN Load Cell Re-Calibration & Crosshead Alignment',
        description:
          'Load cell exceeded 600 operating hours threshold; minor zero-drift detected during 3-point bend test.',
        status: 'In Progress',
        reportedBy: 'demo_tech_marcus',
        reportedByName: 'Marcus Vance',
        assignedTo: 'Marcus Vance',
        scheduledDate: tomorrow,
        resolvedDate: '',
        notes: 'Replacement calibration weights staged in Mechanics Lab D-120.',
      },
      {
        id: 'demo_mnt_2',
        equipmentId: 'eq_centrifuge',
        equipmentName: 'Centrifuge Machine',
        type: 'Scheduled Service',
        severity: 'Medium',
        title: 'Rotor Bearing Lubrication & Refrigerant Check',
        description:
          'Instrument crossed 500h usage threshold (528h logged). Preventive rotor inspection scheduled.',
        status: 'Scheduled',
        reportedBy: 'demo_tech_marcus',
        reportedByName: 'Marcus Vance',
        assignedTo: 'Marcus Vance',
        scheduledDate: addDaysIso(today, 2),
        resolvedDate: '',
        notes: 'Keep bookings cleared after 16:00 on service date.',
      },
      {
        id: 'demo_mnt_3',
        equipmentId: 'eq_digital_microscope',
        equipmentName: 'Digital Microscope',
        type: 'Fault Report',
        severity: 'Low',
        title: '488 nm Laser Shutter Occasional Delay',
        description:
          'Observed 300ms shutter lag when switching rapidly from brightfield to 488 nm channel.',
        status: 'Open',
        reportedBy: 'demo_researcher_maya',
        reportedByName: 'Dr. Maya Lin',
        assignedTo: 'Marcus Vance',
        scheduledDate: '',
        resolvedDate: '',
        notes: 'Imaging still operational; technician inspection queued.',
      },
      {
        id: 'demo_mnt_4',
        equipmentId: 'eq_spectrophotometer',
        equipmentName: 'Spectrophotometer',
        type: 'Scheduled Service',
        severity: 'Low',
        title: 'Deuterium Lamp Intensity Verification',
        description: 'Routine 40-day optical baseline and wavelength accuracy calibration with holmium oxide filter.',
        status: 'Resolved',
        reportedBy: 'demo_tech_marcus',
        reportedByName: 'Marcus Vance',
        assignedTo: 'Marcus Vance',
        scheduledDate: addDaysIso(today, -40),
        resolvedDate: addDaysIso(today, -40),
        notes: 'Passed ±0.1 nm wavelength verification across UV-Vis spectrum.',
      },
    ];

    for (const m of demoMaintenance) {
      const { id, ...mPayload } = m;
      batch2.set(doc(db, 'maintenanceRecords', id), {
        ...mPayload,
        isDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch2.set(doc(db, 'waitlists', `eq_digital_microscope_${today}_demo_researcher_elena`), {
      equipmentId: 'eq_digital_microscope',
      equipmentName: 'Digital Microscope',
      userId: 'demo_researcher_elena',
      userName: 'Elena Rostova',
      date: today,
      preferredStartTime: '09:00',
      preferredEndTime: '11:00',
      purpose: 'Backup morning imaging slot for PDMS microfluidic channel thickness validation.',
      status: 'Waiting',
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch2.set(doc(db, 'notifications', 'demo_notif_admin_1'), {
      userId: adminUid,
      title: '3 Pending Booking Requests Awaiting Review',
      message: 'Sample demo reservations for Digital Microscope, Spectrophotometer, and Analytical Balance are ready for approval testing.',
      category: 'booking_submitted',
      read: false,
      relatedId: 'demo_bk_2',
      isDemo: true,
      createdAt: serverTimestamp(),
    });

    batch2.set(doc(db, 'notifications', 'demo_notif_admin_2'), {
      userId: adminUid,
      title: 'Utilization Threshold Reached: Centrifuge Machine',
      message: 'LAB-CEN-002 reached 528h / 500h service interval. Preventive inspection scheduled.',
      category: 'maintenance_scheduled',
      read: false,
      relatedId: 'demo_mnt_2',
      isDemo: true,
      createdAt: serverTimestamp(),
    });

    batch2.set(doc(db, 'meta', 'demoState'), {
      demoSeeded: true,
      seededBy: adminUid,
      updatedAt: serverTimestamp(),
    });

    await batch2.commit();
    return { seeded: true, count: demoEquipment.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, stepPath);
  }
}

export async function clearDemoDataset(adminUid: string): Promise<void> {
  try {
    await purgeExistingDemoDocs(adminUid);

    const batch = writeBatch(db);
    batch.set(doc(db, 'meta', 'demoState'), {
      demoSeeded: false,
      seededBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'clearDemoDataset');
  }
}
