// dHybridR input file schema — every parameter from every Read* subroutine
// dim: 0=scalar, 'DIM'=DIM-dependent, 'DIM2'=DIM*2, 'BDIM'=2*(DIM-1), 'VDIM'=always 3, 'VARIABLE'=supplied length, N=fixed
// layout: 'minmax' = the code reads this DIM2 array as all mins then all maxs (xmin,ymin,zmin,xmax,ymax,zmax);
//   the form keeps per-axis (min,max) pairs and generator.js/parser.js permute at the file boundary
// type: 'int','real','bool','str','strarr'
// dimLabels: array component labels; $...$ renders inline LaTeX
// perSpecies sections repeat n_species times

const SCHEMA = {
  node_conf: {
    namelist: 'nl_node_conf',
    label: 'Node Configuration',
    desc: 'MPI decomposition of the grid. The product of ranks must equal the number of MPI ranks launched.',
    required: true,
    fields: [
      { key: 'ranks', label: 'ranks', type: 'int', dim: 'DIM', editor_initial_value: [1, 1, 1], required: true,
        hint: 'MPI ranks per dimension; their product is the total MPI rank count',
        dimLabels: ['$x$','$y$','$z$'] },
    ]
  },

  time: {
    namelist: 'nl_time',
    label: 'Time',
    desc: 'Simulation time and speed of light in code units. Choose n_steps or t_end.',
    required: true,
    fields: [
      { key: 'dt', label: 'dt', type: 'real', dim: 0, editor_initial_value: 0.0025, required: true, hint: 'Simulation time per step; must be positive' },
      { key: 'n_steps', label: 'n_steps', type: 'int', dim: 0, editor_initial_value: 2000, required_if: { absent: 'time.t_end' }, hint: 'Final simulation step; -1 = determine from t_end' },
      { key: 't_end', label: 't_end', type: 'real', dim: 0, editor_initial_value: -1, required_if: { absent: 'time.n_steps' }, hint: 'End time; n_steps is rounded from t_end/dt. Set n_steps=-1 to use this; -1 disables it' },
      { key: 'c', label: 'c', type: 'real', dim: 0, default: 100, hint: 'Speed of light in code velocity units' },
    ]
  },

  grid_space: {
    namelist: 'nl_grid_space',
    label: 'Grid & Space',
    desc: 'Grid resolution, domain lengths, and electromagnetic field boundaries.',
    required: true,
    fields: [
      { key: 'n_cells', label: 'n_cells', type: 'int', dim: 'DIM', editor_initial_value: [128, 128, 128], required: true,
        hint: 'Grid cells per dimension',
        dimLabels: ['$N_x$','$N_y$','$N_z$'] },
      { key: 'box_size', label: 'box_size', type: 'real', dim: 'DIM', editor_initial_value: [64, 64, 64], required: true,
        hint: 'Domain length per dimension in code length units; coordinates run from 0 to this value',
        dimLabels: ['$L_x$','$L_y$','$L_z$'] },
      { key: 'boundary_types', label: 'boundary_types', type: 'strarr', dim: 'DIM2', default: ['per', 'per', 'per', 'per', 'per', 'per'],
        options: ['per','reflect','open','mirror'],
        optionLabels: { reflect: 'reflect (pec)', mirror: 'mirror (pmc)' },
        optionAliases: { pec: 'reflect', pmc: 'mirror' },
        hint: 'Field boundaries in x-low, x-high, y-low, y-high, z-low, z-high order: per = periodic, open = open, reflect/pec = perfect electric conductor, mirror/pmc = perfect magnetic conductor',
        dimLabels: ['$x_l$','$x_r$','$y_l$','$y_r$','$z_l$','$z_r$'] },
    ]
  },

  fluid_electrons: {
    namelist: 'nl_fluid_electrons',
    label: 'Fluid Electrons',
    desc: 'Electron pressure from a polytropic law or an evolution equation. Pressure, density, and temperature use code units.',
    required: true,
    fields: [
      { key: 'closure', label: 'closure', type: 'str', dim: 0, default: 'evolved', options: ['polytropic','evolved'],
        hint: 'polytropic: $P_e = K_e n_e^{\\gamma_e}$; evolved: advance $P_e$ from initial temperature $T_e$, with optional heat conduction' },
      { key: 'Ke', label: 'Ke', type: 'real', dim: 0, editor_initial_value: 1, required_if: { section: 'fluid_electrons', key: 'closure', value: 'polytropic' }, requires: { section: 'fluid_electrons', key: 'closure', value: 'polytropic' },
        hint: 'Coefficient in $P_e = K_e n_e^{\\gamma_e}$; accepted only for polytropic electrons' },
      { key: 'Te', label: 'Te', type: 'str', dim: 0, editor_initial_value: '1.', required_if: { section: 'fluid_electrons', key: 'closure', value: 'evolved' }, fparser: true, requires: { section: 'fluid_electrons', key: 'closure', value: 'evolved' },
        hint: 'Initial and inflow temperature $T_e(\\mathbf{x}, n_e)$, with $P_e = n_e T_e$. Expression in spatial coordinates and electron density n; evolved closure only' },
      { key: 'gamma_e', label: 'gamma_e', type: 'real', dim: 0, editor_initial_value: 1.67, required: true, hint: 'Electron adiabatic index; used by both closures' },
      { key: 'kappa', label: 'kappa', type: 'real', dim: 0, default: 0, requires: { section: 'fluid_electrons', key: 'closure', value: 'evolved' },
        hint: 'Electron heat conductivity in code units; 0 disables conduction (evolved closure only)' },
    ]
  },

  global_output: {
    namelist: 'nl_global_output',
    label: 'Output',
    desc: 'Shared cadence for field, species moment, phase-space, and forcing dumps, plus energy reports in the run log. Raw particles, tracks, and Ascent have their own controls.',
    required: true,
    fields: [
      { key: 'dump_grid', label: 'dump_grid', type: 'bool', dim: 0, default: true, hint: 'Enable field, species moment, phase-space, and forcing dumps, plus energy reports' },
      { key: 'dump_every', label: 'dump_every', type: 'int', dim: 0, default: 100, hint: 'Steps between field, moment, phase-space, forcing, and energy diagnostics; -1 = use dump_dt' },
      { key: 'dump_dt', label: 'dump_dt', type: 'real', dim: 0, default: -1, hint: 'Simulation time between field, moment, phase-space, forcing, and energy diagnostics; set dump_every=-1 to use this. -1 = use dump_every', advanced: true },
      { key: 'output_folder', label: 'output_folder', type: 'str', dim: 0, default: 'Output', hint: 'Directory for simulation diagnostics' },
      { key: 'io_mode', label: 'io_mode', type: 'str', dim: 0, default: 'PARALLEL', options: ['PARALLEL','SERIAL'], hint: 'HDF5 grid output: PARALLEL writes collectively from MPI ranks; SERIAL gathers data to one rank' },
    ]
  },

  ascent: {
    namelist: 'nl_ascent',
    label: 'Ascent In-Situ Visualization',
    desc: 'Render fields, moments, and phase-space plots to image files during the run, independently of HDF5 dumps. Requires an Ascent-enabled build. See <a href="https://ascent.readthedocs.io" target="_blank" rel="noopener noreferrer">ascent.readthedocs.io</a>.',
    required: false,
    enabled: false,
    groups: [
      { title: 'Cadence', keys: ['enabled','dump_every','dump_dt'] },
      { title: 'What to render',
        desc: 'Select fields, species moments, and phase spaces to render.',
        keys: ['default_field_type','outputs'] },
      { title: 'Advanced', keys: ['actions_file'] },
    ],
    fields: [
      { key: 'enabled', label: 'enabled', type: 'bool', dim: 0, default: true, hint: 'Enable Ascent rendering.' },
      { key: 'dump_every', label: 'dump_every', type: 'int', dim: 0, default: 50, hint: 'Steps between renders when dump_dt is not positive' },
      { key: 'dump_dt', label: 'dump_dt', type: 'real', dim: 0, default: -1, advanced: true,
        hint: 'Simulation time between renders; a positive value takes precedence over dump_every. -1 = use dump_every' },
      { key: 'default_field_type', label: 'default_field_type', type: 'str', dim: 0, default: 'Total', options: ['Total','Self','External'],
        hint: 'B/E field part used when an output has no :Type suffix: Total, Self (total minus imposed), or External (imposed)' },
      { key: 'outputs', label: 'outputs', type: 'str', dim: 0, default: 'Bmagnitude', quotedList: true, hint: 'Fields and phase spaces to render; B/E names may include :Total, :Self, or :External. $u$ = proper velocity; et uses $\\ln(E)$',
        phaseCheckboxes: true,
        phaseOptions: [
          { name: 'Bmagnitude', minDim: 0, group: 'Magnetic Field', typed: true },
          { name: 'Bx',         minDim: 0, group: 'Magnetic Field', typed: true },
          { name: 'By',         minDim: 0, group: 'Magnetic Field', typed: true },
          { name: 'Bz',         minDim: 0, group: 'Magnetic Field', typed: true },
          { name: 'Emagnitude', minDim: 0, group: 'Electric Field', typed: true },
          { name: 'Ex',         minDim: 0, group: 'Electric Field', typed: true },
          { name: 'Ey',         minDim: 0, group: 'Electric Field', typed: true },
          { name: 'Ez',         minDim: 0, group: 'Electric Field', typed: true },
          { name: 'Vmagnitude', minDim: 0, group: 'Fluid Velocity (per species)' },
          { name: 'Vx',         minDim: 0, group: 'Fluid Velocity (per species)' },
          { name: 'Vy',         minDim: 0, group: 'Fluid Velocity (per species)' },
          { name: 'Vz',         minDim: 0, group: 'Fluid Velocity (per species)' },
          { name: 'P',          minDim: 0, group: 'Pressure (per species)' },
          { name: 'Pxx',        minDim: 0, group: 'Pressure (per species)' },
          { name: 'Pyy',        minDim: 0, group: 'Pressure (per species)' },
          { name: 'Pzz',        minDim: 0, group: 'Pressure (per species)' },
          { name: 'Pxy',        minDim: 0, group: 'Pressure (per species)' },
          { name: 'Pyz',        minDim: 0, group: 'Pressure (per species)' },
          { name: 'Pzx',        minDim: 0, group: 'Pressure (per species)' },
          { name: 'x3x2x1',     minDim: 0, group: 'Charge Density (per species)' },
          { name: 'x2x1',       minDim: 2, group: 'Position-Position' },
          { name: 'x3x1',       minDim: 3, group: 'Position-Position' },
          { name: 'x3x2',       minDim: 3, group: 'Position-Position' },
          { name: 'u2u1',       minDim: 0, group: 'Proper velocity-Proper velocity' },
          { name: 'u3u1',       minDim: 0, group: 'Proper velocity-Proper velocity' },
          { name: 'u3u2',       minDim: 0, group: 'Proper velocity-Proper velocity' },
          { name: 'u1x1',       minDim: 1, group: 'Position-Proper velocity' },
          { name: 'u2x2',       minDim: 2, group: 'Position-Proper velocity' },
          { name: 'u3x3',       minDim: 3, group: 'Position-Proper velocity' },
          { name: 'u1x2',       minDim: 2, group: 'Position-Proper velocity' },
          { name: 'u1x3',       minDim: 3, group: 'Position-Proper velocity' },
          { name: 'u2x1',       minDim: 1, group: 'Position-Proper velocity' },
          { name: 'u2x3',       minDim: 3, group: 'Position-Proper velocity' },
          { name: 'u3x1',       minDim: 1, group: 'Position-Proper velocity' },
          { name: 'u3x2',       minDim: 2, group: 'Position-Proper velocity' },
          { name: 'utx1',       minDim: 1, group: '$|u|$ vs Position' },
          { name: 'utx2',       minDim: 2, group: '$|u|$ vs Position' },
          { name: 'utx3',       minDim: 3, group: '$|u|$ vs Position' },
          { name: 'etx1',       minDim: 1, group: '$\\ln(E)$ vs Position' },
          { name: 'etx2',       minDim: 2, group: '$\\ln(E)$ vs Position' },
          { name: 'etx3',       minDim: 3, group: '$\\ln(E)$ vs Position' },
        ] },
      { key: 'actions_file', label: 'actions_file', type: 'str', dim: 0, default: '', advanced: true,
        hint: 'Path to a custom ascent_actions.yaml file. Empty = auto-read ascent_actions.yaml from the run directory.' },
    ]
  },

  restart: {
    namelist: 'nl_restart',
    label: 'Restart',
    desc: 'Read saved simulation state or save checkpoints by step count or elapsed wall-clock time.',
    required: true,
    fields: [
      { key: 'do_restart', label: 'do_restart', type: 'bool', dim: 0, default: false, hint: 'Resume the simulation from a checkpoint in restart_dir' },
      { key: 'save_restart', label: 'save_restart', type: 'bool', dim: 0, default: true, hint: 'Enable periodic checkpoint saves' },
      { key: 'save_every', label: 'save_every', type: 'int', dim: 0, default: -1, hint: 'Steps between checkpoint saves; -1 disables this. Choose this or save_every_seconds' },
      { key: 'save_every_seconds', label: 'save_every_seconds', type: 'int', dim: 0, default: 7200, hint: 'Wall-clock seconds between checkpoint saves; -1 disables this. Choose this or save_every' },
      { key: 'check_every', label: 'check_every', type: 'int', dim: 0, default: 100, hint: 'Steps between wall-clock checkpoint checks; does not set the save interval' },
      { key: 'restart_dir', label: 'restart_dir', type: 'str', dim: 0, default: 'Restart', hint: 'Directory for restart checkpoint files (CLI --restart-dir overrides this)' },
    ]
  },

  ext_emf: {
    namelist: 'nl_ext_emf',
    label: 'External EM Fields',
    desc: 'Time-independent imposed fields and initial magnetic perturbations. Expressions use spatial coordinates and the constants supplied here.',
    required: true,
    groups: [
      { title: 'Magnetic Field', keys: ['Bx','By','Bz'] },
      { title: 'Initial $B$ Perturbation ($t=0$)',
        desc: 'Added to the evolving magnetic field once at $t=0$, not on restart. Uses the same constants as the imposed fields. "0." adds nothing.',
        keys: ['Bx_init','By_init','Bz_init'] },
      { title: 'Electric Field', keys: ['Ex','Ey','Ez'] },
      { title: 'Constants & Extras', keys: ['constants','J_ext','B_noise_rms','add_loop','loop_radius','loop_center','loop_current'] },
    ],
    fields: [
      { key: 'Bx', label: 'Bx', type: 'str', dim: 0, default: '0.', hint: 'Imposed magnetic field $B_x(\\mathbf{x})$; spatial expression in code units', fparser: true },
      { key: 'By', label: 'By', type: 'str', dim: 0, default: '0.', hint: 'Imposed magnetic field $B_y(\\mathbf{x})$; spatial expression in code units', fparser: true },
      { key: 'Bz', label: 'Bz', type: 'str', dim: 0, default: '0.', hint: 'Imposed magnetic field $B_z(\\mathbf{x})$; spatial expression in code units', fparser: true },
      { key: 'Bx_init', label: 'Bx_init', type: 'str', dim: 0, default: '0.', fparser: true, advanced: true, hint: 'Initial magnetic perturbation $\\delta B_x(\\mathbf{x})$; spatial expression in code units' },
      { key: 'By_init', label: 'By_init', type: 'str', dim: 0, default: '0.', fparser: true, advanced: true, hint: 'Initial magnetic perturbation $\\delta B_y(\\mathbf{x})$; spatial expression in code units' },
      { key: 'Bz_init', label: 'Bz_init', type: 'str', dim: 0, default: '0.', fparser: true, advanced: true, hint: 'Initial magnetic perturbation $\\delta B_z(\\mathbf{x})$; spatial expression in code units' },
      { key: 'Ex', label: 'Ex', type: 'str', dim: 0, default: '0.', hint: 'Imposed electric field $E_x(\\mathbf{x})$; spatial expression in code units', fparser: true },
      { key: 'Ey', label: 'Ey', type: 'str', dim: 0, default: '0.', hint: 'Imposed electric field $E_y(\\mathbf{x})$; spatial expression in code units', fparser: true },
      { key: 'Ez', label: 'Ez', type: 'str', dim: 0, default: '0.', hint: 'Imposed electric field $E_z(\\mathbf{x})$; spatial expression in code units', fparser: true },
      { key: 'constants', label: 'constants', type: 'real', dim: 'VARIABLE', default: [], textarea: true, hint: 'Comma-separated values for constants(1), constants(2), ... for B/E expressions; blank = none', advanced: true },
      { key: 'J_ext', label: 'J_ext', type: 'real', dim: 'VDIM', default: [0, 0, 0], hint: 'Uniform imposed current vector in code units',
        dimLabels: ['$J_x$','$J_y$','$J_z$'] },
      { key: 'B_noise_rms', label: 'B_noise_rms', type: 'real', dim: 'VDIM', default: [0, 0, 0], hint: 'Initial divergence-free $B$ noise RMS: in 2D $B_{x,\\mathrm{rms}}=B_{y,\\mathrm{rms}}$; in 3D $B_{x,\\mathrm{rms}}=B_{y,\\mathrm{rms}}=B_{z,\\mathrm{rms}}$; in 1D $B_{x,\\mathrm{rms}}=0$. RMS is averaged over each shared component group',
        dimLabels: ['$x$','$y$','$z$'] },
      { key: 'add_loop', label: 'add_loop', type: 'bool', dim: 0, default: false, hint: 'Add the imposed magnetic field of a circular current loop in the $xy$ plane' },
      { key: 'loop_radius', label: 'loop_radius', type: 'real', dim: 0, default: 0, requires: { section: 'ext_emf', key: 'add_loop', value: true }, inactiveAllowed: true, hint: 'Current-loop radius in code length units; must be positive when add_loop is enabled' },
      { key: 'loop_center', label: 'loop_center', type: 'real', dim: 'DIM', default: [0, 0, 0], requires: { section: 'ext_emf', key: 'add_loop', value: true }, inactiveAllowed: true, hint: 'Current-loop center coordinates in code length units',
        dimLabels: ['$x$','$y$','$z$'] },
      { key: 'loop_current', label: 'loop_current', type: 'real', dim: 0, default: 0, requires: { section: 'ext_emf', key: 'add_loop', value: true }, inactiveAllowed: true, hint: 'Loop current in code units; field at the center is $\\mathrm{loop\\_current}/(2\\,\\mathrm{loop\\_radius})$' },
    ]
  },

  ext_force: {
    namelist: 'nl_ext_force',
    label: 'External Force',
    desc: 'Optional random forcing of Fourier modes to drive turbulence.',
    required: false,
    enabled: false,
    fields: [
      { key: 'drive_type', label: 'drive_type', type: 'str', dim: 0, default: 'TURB', options: ['','TURB'], hint: 'TURB enables the Langevin forcing modes; blank disables forcing' },
      { key: 'k_min', label: 'k_min', type: 'real', dim: 0, default: 0.19634954084936207, requires: { section: 'ext_force', key: 'drive_type', value: 'TURB' }, inactiveAllowed: true, hint: 'Minimum driven wavenumber magnitude $|k|$ in inverse code length units; wavelength $\\lambda = 2\\pi/|k|$', advanced: true },
      { key: 'k_max', label: 'k_max', type: 'real', dim: 0, default: 0.2945243112740431, requires: { section: 'ext_force', key: 'drive_type', value: 'TURB' }, inactiveAllowed: true, hint: 'Maximum driven wavenumber magnitude $|k|$; must be at least k_min', advanced: true },
      { key: 'mode_amp', label: 'mode_amp', type: 'real', dim: 0, default: 1, requires: { section: 'ext_force', key: 'drive_type', value: 'TURB' }, inactiveAllowed: true, hint: 'Per-mode Langevin amplitude scale before projection perpendicular to $\\mathbf{k}$; not the total force RMS', advanced: true },
      { key: 'omega', label: 'omega', type: 'real', dim: 0, default: 0, requires: { section: 'ext_force', key: 'drive_type', value: 'TURB' }, inactiveAllowed: true, hint: 'Angular frequency of the forcing modes in radians per code time unit', advanced: true },
      { key: 't_decay', label: 't_decay', type: 'real', dim: 0, default: 1, requires: { section: 'ext_force', key: 'drive_type', value: 'TURB' }, inactiveAllowed: true, hint: 'Positive correlation and decay time of the forcing modes in code time units', advanced: true },
      { key: 't_drive_end', label: 't_drive_end', type: 'real', dim: 0, default: -1, requires: { section: 'ext_force', key: 'drive_type', value: 'TURB' }, inactiveAllowed: true, hint: 'Simulation time when random forcing stops; existing modes then decay. Negative = drive for the whole run', advanced: true },
      { key: 'B_noise_rms', label: 'B_noise_rms', type: 'real', dim: 0, default: 0, requires: { section: 'ext_force', key: 'drive_type', value: 'TURB' }, inactiveAllowed: true, hint: 'Initial $B$ perturbation in the driven wavenumber shell; RMS over spatial components ($B_x$, $B_y$ in 2D). 0 disables it; TURB required', advanced: true },
    ]
  },

  field_diag: {
    namelist: 'nl_field_diag',
    label: 'Field Diagnostics',
    desc: 'Select field and electron diagnostics written at the global_output cadence.',
    required: true,
    fields: [
      { key: 'dump_E', label: 'dump_E', type: 'bool', dim: 4, default: [false, false, true, true],
        hint: 'Electric field outputs: self magnitude, self components, total magnitude, total components; self = total minus imposed',
        dimLabels: ['Self $|E|$','Self $\\vec{E}$','Total $|E|$','Total $\\vec{E}$'] },
      { key: 'dump_B', label: 'dump_B', type: 'bool', dim: 4, default: [false, false, true, true],
        hint: 'Magnetic field outputs: self magnitude, self components, total magnitude, total components; self = total minus imposed',
        dimLabels: ['Self $|B|$','Self $\\vec{B}$','Total $|B|$','Total $\\vec{B}$'] },
      { key: 'dump_J', label: 'dump_J', type: 'bool', dim: 2, default: [false, false],
        hint: 'Current density outputs: magnitude, then all three components',
        dimLabels: ['$|J|$','$\\vec{J}$'] },
      { key: 'dump_Pe', label: 'dump_Pe', type: 'bool', dim: 0, default: false, requires: { section: 'fluid_electrons', key: 'closure', value: 'evolved' },
        hint: 'Electron pressure dump ($P_e$) at the $\\mathcal{G}_1$ grid points, each the mean of the surrounding $\\mathcal{G}_2$ values; evolved closure only' },
      { key: 'dump_Te', label: 'dump_Te', type: 'bool', dim: 0, default: false, requires: { section: 'fluid_electrons', key: 'closure', value: 'evolved' },
        hint: 'Electron temperature dump ($T_e$): the dumped $P_e$ divided by $n_e$ at the $\\mathcal{G}_1$ grid points; evolved closure only' },
    ]
  },

  algorithm: {
    namelist: 'nl_algorithm',
    label: 'Algorithm',
    desc: 'Numerical algorithm settings.',
    required: false,
    fields: [
      { key: 'smooth_external_fields', label: 'smooth_external_fields', type: 'bool', dim: 0, default: false, hint: 'Apply one binomial smoothing pass to imposed $E$ and $B$ during initialization' },
      { key: 'smooth_fields', label: 'smooth_fields', type: 'bool', dim: 0, default: false, hint: 'Smooth self-consistent $E$ and $B$ during the field solve; imposed fields are preserved' },
      { key: 'moment_filter_passes', label: 'moment_filter_passes', type: 'int', dim: 0, default: 0, hint: 'Binomial filter passes for deposited density/current and the self-consistent fields used to push particles; 0 disables filtering' },
      { key: 'E_max_iter', label: 'E_max_iter', type: 'int', dim: 0, default: 4, hint: 'Maximum iterations in each electric-field solve during a time step; must be at least 1. The $E^{n+1/2}$ solve stops only after 3, 7, 11, ... passes ($l$ mod 4 = 3)' },
      { key: 'E_rtol', label: 'E_rtol', type: 'real', dim: 0, default: 0.001, hint: 'Electric-field solver tolerance: the sub-iterations stop when $\\max|\\Delta E| \\leq E_{\\mathrm{atol}} + E_{\\mathrm{rtol}}\\max|E|$' },
      { key: 'E_atol', label: 'E_atol', type: 'real', dim: 0, default: 0, hint: 'Absolute part of the electric-field solver tolerance (0 = relative only)' },
      { key: 'random_seed', label: 'random_seed', type: 'int', dim: 0, default: 0, min: 0, hint: 'Realization of all random draws (particle loading and injection, B_noise_rms seeds, TURB drive): rank r seeds its particles with r + 10000 + random_seed*2^32, so different values share no seed; 0 = the default seeds; a restart loads the saved random states instead' },
    ]
  },

  loadbalance: {
    namelist: 'nl_loadbalance',
    label: 'Load Balancing',
    desc: 'Adjust MPI subdomain boundaries to balance particle counts.',
    required: false,
    fields: [
      { key: 'enabled', label: 'enabled', type: 'bool', dim: 0, default: true, hint: 'Enable load balancing at startup and, if dynamic is true, during the run' },
      { key: 'dynamic', label: 'dynamic', type: 'bool', dim: 0, default: true, hint: 'Allow load balancing during the run; false keeps only the startup balancing' },
      { key: 'every_steps', label: 'every_steps', type: 'int', dim: 0, default: 35, hint: 'Steps between dynamic load-balance checks; must be positive when enabled and dynamic are true' },
    ]
  },

  particles: {
    namelist: 'nl_particles',
    label: 'Particles',
    desc: 'Global particle settings.',
    required: true,
    fields: [
      { key: 'n_species', label: 'n_species', type: 'int', dim: 0, editor_initial_value: 1, required: true, hint: 'Number of particle species; must be at least 1', min: 1 },
      { key: 'gpu_memory_fraction', label: 'gpu_memory_fraction', type: 'real', dim: 0, default: 0.75, build: 'GPU',
        hint: 'Preferred fraction of free GPU memory for particle buffers, shared across species (0 < value <= 1); GPU only' },
      { key: 'gpu_min_headroom', label: 'gpu_min_headroom', type: 'real', dim: 0, default: 0, build: 'GPU', advanced: true,
        hint: 'Minimum extra particle capacity required on every MPI rank; 0.2 means 20% headroom. 0 disables the requirement; startup fails if any rank cannot meet it. GPU only' },
    ]
  },

  // --- Per-species sections ---
  species: {
    namelist: 'nl_species',
    label: 'Species',
    desc: 'Particle species, initial spatial distribution, and proper-velocity distribution. Proper velocity is $\\mathbf{u} = \\gamma\\mathbf{v}$ in code velocity units.',
    required: true, perSpecies: true,
    groups: [
      { title: 'Basic', keys: ['name','distribution','ppc','buffer_headroom','charge','mass_to_charge_ratio'] },
      { title: 'Proper Velocity ($\\mathbf{u} = \\gamma\\mathbf{v}$)', keys: ['u_drift','u_th','u_th_perp','u_shell','u_scale','theta','u_th_parallel','u_drift_profile','pl_slope','pl_min_factor','pl_max_factor'] },
      { title: 'Density', keys: ['number_density','mask','initial_bounds','constants'] },
      { title: 'Particle IDs & Debugging', keys: ['follow_particles','check_duplicate_ids','check_particle_exchange','test_boundaries'] },
    ],
    fields: [
      { key: 'name', label: 'name', type: 'str', dim: 0, default: 'H+', hint: 'Species name' },
      { key: 'distribution', label: 'distribution', type: 'str', dim: 0, default: 'THERMAL', options: ['THERMAL','ISO','POWERLAW','JUTTNER','BIMAXWELLIAN'], hint: 'Distribution before the drift boost: thermal Gaussian, ISO fixed-speed shell, power law, Jüttner, or bimaxwellian' },
      { key: 'ppc', label: 'ppc', type: 'int', dim: 'DIM', default: [4, 4, 4],
        hint: 'Particles per cell per dimension; the total is their product (2,3 gives 6 particles per cell)', dimLabels: ['$x$','$y$','$z$'] },
      { key: 'buffer_headroom', label: 'buffer_headroom', type: 'real', dim: 0, default: 0.2, build: 'CPU', hint: 'Extra particle capacity as a fraction of the initial count; 0.2 reserves 20% extra. CPU only' },
      { key: 'charge', label: 'charge', type: 'int', dim: 0, default: 1, hint: 'Signed particle charge in elementary-charge units; must be a nonzero integer' },
      { key: 'mass_to_charge_ratio', label: 'mass_to_charge_ratio', type: 'real', dim: 0, default: 1, hint: 'Positive mass-to-charge magnitude $m/|q|$ relative to protons (1 = proton)' },
      { key: 'u_drift', label: 'u_drift', type: 'real', dim: 'VDIM', default: [0, 0, 0],
        hint: 'Constant proper drift velocity $\\mathbf{u} = \\gamma\\mathbf{v}$ used for the distribution boost', dimLabels: ['$u_x$','$u_y$','$u_z$'] },
      { key: 'u_th', label: 'u_th', type: 'real', dim: 0, default: 1, distribution: 'thermal', hint: 'Proper-velocity standard deviation per component before the drift boost' },
      { key: 'u_th_perp', label: 'u_th_perp', type: 'real', dim: 0, default: 1, distribution: 'bimaxwellian', hint: 'Proper-velocity standard deviation in each direction perpendicular to imposed $\\mathbf{B}$; the parallel axis is $x$ when $B=0$' },
      { key: 'u_shell', label: 'u_shell', type: 'real', dim: 0, default: 1, distribution: 'iso', hint: 'Fixed proper-speed magnitude $|u|$ of the isotropic shell before the drift boost' },
      { key: 'u_scale', label: 'u_scale', type: 'real', dim: 0, default: 1, distribution: 'powerlaw', hint: 'Proper-speed scale; power-law bounds are u_scale times pl_min_factor and pl_max_factor' },
      { key: 'theta', label: 'theta', type: 'real', dim: 0, default: 1, distribution: 'juttner', hint: 'Positive dimensionless Jüttner temperature $\\theta = k_B T/(mc^2)$' },
      { key: 'u_th_parallel', label: 'u_th_parallel', type: 'real', dim: 0, default: 0, distribution: 'bimaxwellian', hint: 'Proper-velocity standard deviation parallel to imposed $\\mathbf{B}$; values $\\leq 0$ use u_th_perp', advanced: true },
      { key: 'u_drift_profile', label: 'u_drift_profile', type: 'strarr', dim: 'VDIM_STR', default: ['', '', ''],
        fparser: true, hint: 'Three spatial expressions for proper drift velocity, replacing u_drift. Supply all three or leave all blank',
        dimLabels: ['$u_x(\\mathbf{x})$','$u_y(\\mathbf{x})$','$u_z(\\mathbf{x})$'] },
      { key: 'pl_slope', label: 'pl_slope', type: 'real', dim: 0, default: -4, distribution: 'powerlaw', inactiveAllowed: true, hint: 'Exponent of isotropic $f(u) \\propto |u|^{\\mathrm{pl\\_slope}}$; radial counts include an extra $|u|^2$ (POWERLAW only)' },
      { key: 'pl_min_factor', label: 'pl_min_factor', type: 'real', dim: 0, default: 1, distribution: 'powerlaw', inactiveAllowed: true, hint: 'Minimum proper-speed magnitude as a multiple of u_scale (POWERLAW only; requires $0 < \\mathrm{pl\\_min\\_factor} < \\mathrm{pl\\_max\\_factor}$)', advanced: true },
      { key: 'pl_max_factor', label: 'pl_max_factor', type: 'real', dim: 0, default: 1000, distribution: 'powerlaw', inactiveAllowed: true, hint: 'Maximum proper-speed magnitude as a multiple of u_scale (POWERLAW only; requires $0 < \\mathrm{pl\\_min\\_factor} < \\mathrm{pl\\_max\\_factor}$)', advanced: true },
      { key: 'number_density', label: 'number_density', type: 'str', dim: 0, default: '1.', fparser: true, hint: 'Number density $n(\\mathbf{x})$ in code units; changes particle weights, while ppc sets the number of particles' },
      { key: 'mask', label: 'mask', type: 'str', dim: 0, default: '', fparser: true, hint: 'Place initial and injected particles only where the spatial mask $M(\\mathbf{x}) > 0$; it does not scale their weights. Blank = no mask' },
      { key: 'initial_bounds', label: 'initial_bounds', type: 'real', dim: 'DIM2', default: [-1, -1, -1, -1, -1, -1], layout: 'minmax',
        hint: 'Initial placement limits, rounded outward to grid faces before applying mask. Each -1 uses that box edge. File order: all minima, then all maxima',
        dimLabels: ['$x_{\\min}$','$x_{\\max}$','$y_{\\min}$','$y_{\\max}$','$z_{\\min}$','$z_{\\max}$'] },
      { key: 'constants', label: 'constants', type: 'real', dim: 'VARIABLE', default: [], textarea: true, hint: 'Comma-separated values for constants(1), constants(2), ... for number_density/mask/u_drift_profile; blank = none', advanced: true },
      { key: 'follow_particles', label: 'follow_particles', type: 'bool', dim: 0, default: false, hint: 'Assign persistent two-part particle IDs; raw and track diagnostics enable this automatically' },
      { key: 'check_duplicate_ids', label: 'check_duplicate_ids', type: 'bool', dim: 0, default: false, hint: 'Check tagged particles for duplicate IDs on each MPI rank (debug)' },
      { key: 'check_particle_exchange', label: 'check_particle_exchange', type: 'bool', dim: 0, default: false, hint: 'Warn each step if the MPI particle exchange sent and received counts disagree (debug)', advanced: true },
      { key: 'test_boundaries', label: 'test_boundaries', type: 'bool', dim: 0, default: false, hint: 'Run startup boundary checks and verify injected test particles after the first step (debug)', advanced: true },
    ]
  },

  boundary_conditions: {
    namelist: 'nl_boundary_conditions',
    label: 'Boundary Conditions',
    desc: 'Particle boundary conditions per species.',
    required: false, perSpecies: true,
    fields: [
      { key: 'boundary_types', label: 'boundary_types', type: 'strarr', dim: 'DIM2', default: ['per', 'per', 'per', 'per', 'per', 'per'],
        options: ['per','reflect','open'],
        hint: 'Particle boundaries in x-low, x-high, y-low, y-high, z-low, z-high order: per = periodic, reflect = reverse normal velocity, open = remove escaping particles',
        dimLabels: ['$x_l$','$x_r$','$y_l$','$y_r$','$z_l$','$z_r$'] },
    ]
  },

  plasma_injector: {
    namelist: 'nl_plasma_injector',
    label: 'Plasma Injectors',
    desc: 'Fixed injection planes, up to 10 per species. Each uses its species distribution; u_drift sets the crossing direction.',
    required: false, perSpecies: true, multiPerSpecies: true, maxCount: 10, enabled: false,
    fields: [
      { key: 'plane', label: 'plane', type: 'str', dim: 0, default: 'yz', options: ['xy','xz','yz'], hint: 'Plane orientation: yz normal to x, xz normal to y, xy normal to z. 1D requires yz; 2D allows yz or xz' },
      { key: 'plane_position', label: 'plane_position', type: 'real', dim: 0, default: 0, hint: 'Fixed coordinate normal to the plane; clipped to the box and rounded down to a cell boundary' },
      { key: 'transverse_bounds', label: 'transverse_bounds', type: 'real', dim: 'BDIM', editor_initial_value: [0, 0, 0, 0], required_if: { dimensions: [2, 3] }, inputSize: 4, hint: 'Extent along the plane, clipped to the box and rounded outward to grid faces. Set positive widths; file order is all minima then all maxima',
        dimLabels: ['min 1','min 2','max 1','max 2'] },
      { key: 'ppc', label: 'ppc', type: 'int', dim: 'DIM', inherit: 'species.ppc',
        hint: 'Particles per cell per dimension; total is their product. Omitted entries inherit species ppc', dimLabels: ['$x$','$y$','$z$'] },
      { key: 'u_drift', label: 'u_drift', type: 'real', dim: 'VDIM', editor_initial_value: [0, 0, 0], required: true,
        hint: 'Proper drift velocity $\\mathbf{u} = \\gamma\\mathbf{v}$; its nonzero normal component sets injection direction and supply, and boosts sampled velocities unless no_boost is true', dimLabels: ['$u_x$','$u_y$','$u_z$'] },
      { key: 'u_th', label: 'u_th', type: 'real', dim: 0, inherit: 'species.u_th', distribution: 'thermal', hint: 'Proper-velocity standard deviation per component before boost; omitted = species value' },
      { key: 'u_th_perp', label: 'u_th_perp', type: 'real', dim: 0, inherit: 'species.u_th_perp', distribution: 'bimaxwellian', hint: 'Perpendicular proper-velocity standard deviation; preserves the species parallel/perpendicular ratio. Omitted = species value' },
      { key: 'u_shell', label: 'u_shell', type: 'real', dim: 0, inherit: 'species.u_shell', distribution: 'iso', hint: 'Fixed proper-speed magnitude $|u|$ before boost; omitted = species value' },
      { key: 'u_scale', label: 'u_scale', type: 'real', dim: 0, inherit: 'species.u_scale', distribution: 'powerlaw', hint: 'Proper-speed scale with the species power-law slope and bounds factors; omitted = species value' },
      { key: 'theta', label: 'theta', type: 'real', dim: 0, inherit: 'species.theta', distribution: 'juttner', hint: 'Dimensionless Jüttner temperature $\\theta = k_B T/(mc^2)$; omitted = species value' },
      { key: 't_start', label: 't_start', type: 'real', dim: 0, default: 0, hint: 'Simulation time when injection begins' },
      { key: 't_end', label: 't_end', type: 'real', dim: 0, default: 1e+30, hint: 'Simulation time when injection ends' },
      { key: 'number_density', label: 'number_density', type: 'real', dim: 0, default: -1, hint: 'Injected number density in code units; -1 evaluates the species density profile at particle positions' },
      { key: 'no_boost', label: 'no_boost', type: 'bool', dim: 0, default: false, hint: 'Disable the sampler boost; drift still sets injection direction and particle supply' },
      { key: 'hemisphere', label: 'hemisphere', type: 'bool', dim: 0, default: false, hint: 'Before boosting, select the velocity hemisphere whose normal component has the same sign as normal u_drift' },
    ]
  },

  diag_species: {
    namelist: 'nl_diag_species',
    label: 'Species Diagnostics',
    desc: 'Species moments and phase-space histograms written at the global_output cadence.',
    required: false, perSpecies: true,
    fields: [
      { key: 'dump_bulk_velocity', label: 'dump_bulk_velocity', type: 'bool', dim: 2, default: [false, false],
        hint: 'Bulk ordinary velocity $\\mathbf{v}$: magnitude, then all three components',
        dimLabels: ['$|v|$','$\\vec{v}$'] },
      { key: 'dump_pressure', label: 'dump_pressure', type: 'bool', dim: 2, default: [false, false],
        hint: 'Scalar pressure $(P_{xx}+P_{yy}+P_{zz})/3$, then six pressure-tensor components',
        dimLabels: ['$\\operatorname{tr}(\\mathsf{P})/3$','components'] },
      { key: 'phase_spaces', label: 'phase_spaces', type: 'str', dim: 0, default: 'x3x2x1,x2x1,u2u1,u3u1,u3u2,u1x1,u2x2,u1x2,u2x1,u3x1,u3x2,utx1,utx2,etx1,etx2', hint: 'Reduced distributions of position, proper velocity, or kinetic energy. Two-axis outputs use $|Z_s|$ weights; x3x2x1 gives signed local charge density', phaseCheckboxes: true,
        phaseOptions: [
          { name: 'x3x2x1', minDim: 0, group: 'Charge Density' },
          { name: 'x2x1',   minDim: 2, group: 'Position-Position' },
          { name: 'x3x1',   minDim: 3, group: 'Position-Position' },
          { name: 'x3x2',   minDim: 3, group: 'Position-Position' },
          { name: 'u2u1',   minDim: 0, group: 'Proper velocity-Proper velocity' },
          { name: 'u3u1',   minDim: 0, group: 'Proper velocity-Proper velocity' },
          { name: 'u3u2',   minDim: 0, group: 'Proper velocity-Proper velocity' },
          { name: 'u1x1',   minDim: 1, group: 'Position-Proper velocity' },
          { name: 'u2x2',   minDim: 2, group: 'Position-Proper velocity' },
          { name: 'u3x3',   minDim: 3, group: 'Position-Proper velocity' },
          { name: 'u1x2',   minDim: 2, group: 'Position-Proper velocity' },
          { name: 'u1x3',   minDim: 3, group: 'Position-Proper velocity' },
          { name: 'u2x1',   minDim: 1, group: 'Position-Proper velocity' },
          { name: 'u2x3',   minDim: 3, group: 'Position-Proper velocity' },
          { name: 'u3x1',   minDim: 1, group: 'Position-Proper velocity' },
          { name: 'u3x2',   minDim: 2, group: 'Position-Proper velocity' },
          { name: 'utx1',   minDim: 1, group: '$|u|$ vs Position' },
          { name: 'utx2',   minDim: 2, group: '$|u|$ vs Position' },
          { name: 'utx3',   minDim: 3, group: '$|u|$ vs Position' },
          { name: 'etx1',   minDim: 1, group: '$\\ln(E)$ vs Position' },
          { name: 'etx2',   minDim: 2, group: '$\\ln(E)$ vs Position' },
          { name: 'etx3',   minDim: 3, group: '$\\ln(E)$ vs Position' },
        ] },
      { key: 'u_bins', label: 'u_bins', type: 'int', dim: 'VDIM', default: [512, 512, 512],
        min: 1, hint: 'Positive bins per proper-velocity component; omitted components use 512. $|u|$ uses their average rounded down; $\\ln(E)$ uses 256 bins',
        dimLabels: ['$u_1$','$u_2$','$u_3$'] },
      { key: 'x_bins', label: 'x_bins', type: 'int', dim: 'DIM', default: [256, 256, 256],
        hint: 'Histogram bins per spatial dimension; each must be at least 1',
        dimLabels: ['$x$','$y$','$z$'] },
    ]
  },

  raw_diag: {
    namelist: 'nl_raw_diag',
    label: 'Raw Diagnostics',
    desc: 'Individual particle records with positions, ordinary velocities, charge weights, and IDs. Uses its own output cadence.',
    required: false, perSpecies: true,
    fields: [
      { key: 'enabled', label: 'enabled', type: 'bool', dim: 0, default: false, hint: 'Enable individual particle dumps for this species' },
      { key: 'dump_every', label: 'dump_every', type: 'int', dim: 0, default: -1, hint: 'Steps between raw dumps; -1 = use dump_dt' },
      { key: 'dump_dt', label: 'dump_dt', type: 'real', dim: 0, default: -1, hint: 'Simulation time between raw dumps; set dump_every=-1 to use this. -1 = use dump_every', advanced: true },
      { key: 'bounds', label: 'bounds', type: 'real', dim: 'DIM2', default: [-1, -1, -1, -1, -1, -1], layout: 'minmax',
        hint: 'Keep particles with $x_{\\min} \\leq x < x_{\\max}$ on each axis. Each -1 uses that box edge. File order: all minima, then all maxima',
        dimLabels: ['$x_{\\min}$','$x_{\\max}$','$y_{\\min}$','$y_{\\max}$','$z_{\\min}$','$z_{\\max}$'] },
      { key: 'sample_fraction', label: 'sample_fraction', type: 'real', dim: 0, default: 1, hint: 'Random fraction of particles passing bounds, speed_min, and filter; 0 = none, 1 = all' },
      { key: 'speed_min', label: 'speed_min', type: 'real', dim: 0, default: 0, hint: 'Minimum ordinary speed $|v|$ in code velocity units; equality is included' },
      { key: 'filter', label: 'filter', type: 'str', dim: 0, default: '1.', fparser: true, hint: 'Particle filter $f(\\mathbf{x},\\mathbf{v}) > 0$, combined with bounds, speed_min, and sample_fraction. Uses spatial coordinates and ordinary velocity vx,vy,vz.' },
      { key: 'constants', label: 'constants', type: 'real', dim: 'VARIABLE', default: [], textarea: true, hint: 'Comma-separated values for constants(1), constants(2), ... for filter; blank = none', advanced: true },
    ]
  },

  track_diag: {
    namelist: 'nl_track_diag',
    label: 'Track Diagnostics',
    desc: 'Sample trajectories of selected particle IDs and periodically write the accumulated samples.',
    required: false, perSpecies: true,
    fields: [
      { key: 'enabled', label: 'enabled', type: 'bool', dim: 0, default: false, hint: 'Track the particle IDs listed in track_ids_file' },
      { key: 'include_fields', label: 'include_fields', type: 'bool', dim: 0, default: false, hint: 'Include interpolated $E$ and $B$ at each tracked particle position' },
      { key: 'dump_every', label: 'dump_every', type: 'int', dim: 0, default: -1, hint: 'Steps between writing accumulated track samples; must be positive when enabled' },
      { key: 'sample_every', label: 'sample_every', type: 'int', dim: 0, default: -1, hint: 'Steps between recording trajectory samples in memory; must be positive when enabled' },
      { key: 'track_ids_file', label: 'track_ids_file', type: 'str', dim: 0, default: './input/tags', hint: 'Text file of two-part particle IDs, one comma-separated pair per line; lines starting with ! are comments' },
    ]
  },
};


// Section ordering for the UI sidebar
const SECTION_ORDER = [
  { header: 'Simulation' },
  'node_conf', 'time', 'grid_space',
  { header: 'Physics' },
  'fluid_electrons', 'ext_emf', 'ext_force', 'algorithm',
  { header: 'Output' },
  'global_output', 'ascent', 'field_diag', 'restart',
  { header: 'Particles' },
  'particles', 'loadbalance',
  { header: 'Per Species' },
  'species', 'boundary_conditions', 'plasma_injector',
  'diag_species', 'raw_diag', 'track_diag',
];

// Presets
const PRESETS = [
  {
    name: '2D Periodic Box',
    desc: 'Simple 2D periodic test with 1 species',
    dim: 2,
    values: {
      node_conf: { ranks: [1,1] },
      time: { dt: 0.001768, n_steps: 2000, c: 100 },
      grid_space: { n_cells: [20,20], box_size: [10,10], boundary_types: ['per','per','per','per'] },
      ext_emf: { Bx: '0.6', By: '0.33', Bz: '-.25' },
      species: [{ ppc: [2,2], u_th: 1 }],
      boundary_conditions: [{ boundary_types: ['per','per','per','per'] }],
      diag_species: [{ x_bins: [20,20] }],
      restart: { save_every: -1, save_every_seconds: 7200, check_every: 100 },
    }
  },
  {
    name: '3D Periodic Box',
    desc: 'Simple 3D periodic test with 1 species',
    dim: 3,
    values: {
      node_conf: { ranks: [1,1,1] },
      time: { dt: 0.001443, n_steps: 2000, c: 100 },
      grid_space: { n_cells: [20,20,20], box_size: [10,10,10], boundary_types: ['per','per','per','per','per','per'] },
      ext_emf: { Bx: '0.6', By: '0.33', Bz: '-.25' },
      species: [{ ppc: [2,2,2], u_th: 1 }],
      boundary_conditions: [{ boundary_types: ['per','per','per','per','per','per'] }],
      diag_species: [{ x_bins: [20,20,20] }],
      restart: { save_every: -1, save_every_seconds: 7200, check_every: 100 },
    }
  },
  {
    name: '2D Shock',
    desc: 'Parallel shock with conducting/open boundaries',
    dim: 2,
    values: {
      node_conf: { ranks: [1,1] },
      time: { dt: 0.001768, n_steps: 1024, c: 100 },
      grid_space: { n_cells: [128,128], box_size: [64,64], boundary_types: ['reflect','open','per','per'] },
      fluid_electrons: { closure: 'polytropic', Ke: 1 },
      global_output: { dump_every: 256, output_folder: 'Output' },
      ext_emf: { Bx: '1.', By: '0.', Bz: '0.' },
      algorithm: { moment_filter_passes: 1, smooth_external_fields: true },
      species: [{ u_drift: [-30,0,0], u_th: 1, ppc: [2,2] }],
      boundary_conditions: [{ boundary_types: ['reflect','open','per','per'] }],
      plasma_injector: [[{ plane: 'yz', plane_position: 64, transverse_bounds: [0,64], u_drift: [-30,0,0], u_th: 1, ppc: [2,2] }]],
      diag_species: [{ x_bins: [128,128] }],
      restart: { save_every: -1, save_every_seconds: 7200, check_every: 100 },
    }
  },
  {
    name: '3D Shock',
    desc: 'Parallel shock with conducting/open boundaries',
    dim: 3,
    values: {
      node_conf: { ranks: [1,1,1] },
      time: { dt: 0.0009623, n_steps: 1024, c: 100 },
      grid_space: { n_cells: [64,64,64], box_size: [32,32,32], boundary_types: ['reflect','open','per','per','per','per'] },
      fluid_electrons: { closure: 'polytropic', Ke: 1 },
      global_output: { dump_every: 256, output_folder: 'Output' },
      ext_emf: { Bx: '1.', By: '0.', Bz: '0.' },
      algorithm: { moment_filter_passes: 1, smooth_external_fields: true },
      species: [{ u_drift: [-30,0,0], u_th: 1, ppc: [2,2,2] }],
      boundary_conditions: [{ boundary_types: ['reflect','open','per','per','per','per'] }],
      plasma_injector: [[{ plane: 'yz', plane_position: 32, transverse_bounds: [0,0,32,32], u_drift: [-30,0,0], u_th: 1, ppc: [2,2,2] }]],
      diag_species: [{ x_bins: [64,64,64] }],
      restart: { save_every: -1, save_every_seconds: 7200, check_every: 100 },
    }
  },
  {
    name: '2D Alfven Wave',
    desc: 'Small-amplitude circularly polarized Alfven wave propagating along +x.',
    dim: 2,
    values: {
      node_conf: { ranks: [1,1] },
      time: { dt: 0.001768, n_steps: -1, t_end: 256, c: 100 },
      grid_space: { n_cells: [256,32], box_size: [128,16], boundary_types: ['per','per','per','per'] },
      global_output: { dump_every: -1, dump_dt: 1.0, output_folder: 'Output' },
      ext_emf: { Bx: '1.', By: '0.', Bz: '0.', constants: [0.01,0.04908738521234052],
        By_init: 'constants(1)*cos(constants(2)*x)', Bz_init: 'constants(1)*sin(constants(2)*x)' },
      algorithm: { moment_filter_passes: 4, smooth_external_fields: true },
      // Match the ion-cyclotron branch: k=2*pi/128, u_perp=-B_perp/v_phase.
      species: [{ ppc: [8,8], u_th: 0.1, constants: [0.01,0.04908738521234052,1.0248448436835578],
        u_drift_profile: ['0.','-constants(1)*constants(3)*cos(constants(2)*x)','-constants(1)*constants(3)*sin(constants(2)*x)'] }],
      boundary_conditions: [{ boundary_types: ['per','per','per','per'] }],
      diag_species: [{ x_bins: [256,32] }],
      field_diag: { dump_B: [false,true,false,true] },
      restart: { save_every: -1, save_every_seconds: 7200, check_every: 100 },
    }
  },
];
