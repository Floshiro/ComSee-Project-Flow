export function useAuth() {
  // Demo mode - always return authenticated state for testing database persistence
  const demoUser = {
    id: "demo-user",
    firstName: "Utilisateur",
    lastName: "Demo",
    email: "demo@exemple.com",
    profileImageUrl: null,
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  return {
    user: demoUser,
    isLoading: false,
    isAuthenticated: true,
  };
}
