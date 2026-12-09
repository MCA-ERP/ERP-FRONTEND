/** Staff leave is decided by the Principal; only the Principal's own leave goes to the School Admin. */
export const mayDecideStaffLeave = (role: string, approver: string | undefined) =>
  approver === "School Admin" ? role === "InstitutionAdmin" : role === "Principal" || role === "VicePrincipal";
