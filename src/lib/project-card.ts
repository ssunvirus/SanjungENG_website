export type Project = {
  id: string;
  category: "냉동공조" | "패브릭덕트";
  tag: string;
  title: string;
  description: string;
  image: string;
  imageTop: string;
  imageLeft?: string;
  imageFit?: "contain" | "cover";
  thumbnailImage?: string;
  href: string;
  homeImage?: string;
  mobileTag?: string;
  location?: string;
  workDescription?: string;
  blogUrl?: string;
  video?: { src: string; caption: string; poster?: string };
};
