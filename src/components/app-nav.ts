import {
  Sun, Compass, MessageCircleHeart, School, Leaf, Map, Sprout, BookOpen, Settings, MessageSquare,
} from "lucide-react";

export const PRIMARY_NAV = [
  { to: "/today", label: "Today", icon: Sun },
  { to: "/explore", label: "Explore", icon: Compass },
  { to: "/coach", label: "Coach", icon: MessageCircleHeart },
  { to: "/school", label: "School", icon: School },
] as const;

export const MORE_NAV = [
  { to: "/habits", label: "Habits & Yoga", icon: Leaf },
  { to: "/plans", label: "Learning Plans", icon: Map },
  { to: "/journey", label: "Growth Journey", icon: Sprout },
  { to: "/resources", label: "Parent Resources", icon: BookOpen },
  { to: "/profile", label: "Profile & Settings", icon: Settings },
  { to: "/feedback", label: "Feedback", icon: MessageSquare },
] as const;
