
export const ERROR_INTERVENTION = {
  fim_before_cmd: { preferRoles: ['diagnosis', 'guided_example'], preferApproaches: ['diagnose_fim_before_command', 'teach_then_match_roles', 'build_incomplete_placar'] },
  cmd_outside: { preferRoles: ['diagnosis', 'application'], preferApproaches: ['build_incomplete_placar', 'diagnose_fim_before_command'] },
  alg_not_first: { preferRoles: ['guided_example', 'recognition'], preferApproaches: ['teach_then_match_roles', 'order_and_role_inicio'] },
  alg_first: { preferRoles: ['guided_example', 'application'], preferApproaches: ['teach_then_match_roles', 'build_slots_estoque'] },
  ini_second: { preferRoles: ['guided_example'], preferApproaches: ['teach_then_match_roles'] },
  fim_last: { preferRoles: ['application', 'diagnosis'], preferApproaches: ['build_incomplete_placar', 'build_slots_estoque'] },
  cmd_middle: { preferRoles: ['application'], preferApproaches: ['build_slots_estoque'] },
  inicio_role: { preferRoles: ['guided_example', 'comprehension'], preferApproaches: ['teach_then_match_roles', 'order_and_role_inicio'] },
  name: { preferRoles: ['guided_example'], preferApproaches: ['teach_then_match_roles'] },
  start: { preferRoles: ['guided_example'], preferApproaches: ['teach_then_match_roles'] },
  end: { preferRoles: ['guided_example', 'diagnosis'], preferApproaches: ['teach_then_match_roles', 'diagnose_fim_before_command'] },
  action: { preferRoles: ['guided_example', 'application'], preferApproaches: ['teach_then_match_roles', 'build_slots_estoque'] },
}


export function preferredApproachesForError(errorCode) {
  return ERROR_INTERVENTION[errorCode]?.preferApproaches || []
}

export function preferredRolesForError(errorCode) {
  return ERROR_INTERVENTION[errorCode]?.preferRoles || []
}
