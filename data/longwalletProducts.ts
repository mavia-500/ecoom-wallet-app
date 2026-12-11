import { generateReviews, Review } from "./reviews";

interface Product {
  id: number;
  title: string;
  description: string;
  image: string[];
  /** Optional product video path under /public (lazy-loaded only after tap play). */
  video?: string;
  color: string;
  price: number;
  discountedPrice: number;
  stock: number;
  reviews: Review[];
}

const longwalletProducts: Product[] = [
  {
    id: 10,
    title: "Heritage Leather Dopp Kit",
    description:
      "Timeless craftsmanship meets modern functionality. The Heritage Leather Dopp Kit is designed for those who appreciate refined style, exceptional quality, and everyday practicality.\n\nFeaturing a rich cognac finish, distinctive leather grain, and elegant vintage character, this travel essential reflects sophistication in every detail. Its spacious interior keeps your grooming essentials, toiletries, and personal belongings neatly organized, while the antique brass-tone zipper and sturdy leather handle complement its premium design.\n\nWhether you're preparing for a business trip, a weekend getaway, or simply organizing your daily essentials, the Heritage Leather Dopp Kit is the perfect companion for every journey.\n\nKey Features\n\nPremium Leather: Rich texture with a distinctive vintage finish.\nSpacious Interior: Ample room for grooming and travel essentials.\nAntique Brass-Tone Zipper: Elegant and secure closure.\nReinforced Stitching: Designed for long-lasting durability.\nLeather Carry Handle: Comfortable and convenient portability.\nTimeless Design: A sophisticated look that never goes out of style.",
    image: [
      "/assets/longwallet/heritage-leather-dopp-kit-1.jpg",
      "/assets/longwallet/heritage-leather-dopp-kit-2.jpg",
      "/assets/longwallet/heritage-leather-dopp-kit-3.jpg",
      "/assets/longwallet/heritage-leather-dopp-kit-4.jpg",
      "/assets/longwallet/heritage-leather-dopp-kit-5.jpg",
      "/assets/longwallet/heritage-leather-dopp-kit-6.jpg",
    ],
    video: "/assets/longwallet/heritage-leather-dopp-kit.mp4",
    color: "Cognac",
    price: 11000,
    discountedPrice: 0,
    stock: 15,
    reviews: generateReviews(10, "longwallet"),
  },
  {
    id: 2,
    title: "Attractive Leather Wallet",
    description:
      "Carry your cash and cards in a wallet made to last. This long wallet is handcrafted from genuine leather , finished with neat white contrast stitching along every edge.\n\nThe inside is organised and easy to use. There is a full-length zip compartment for cash, coins and receipts, along with multiple card slots and a snap-button inner pocket. A snap-button flap keeps everything closed, and the slim body slips easily into a bag or jacket pocket. The leather is smooth and soft, and it will develop a richer look over time.\n\nFeatures\n\nGenuine leather, handcrafted\nFull-length zip compartment\nMultiple card slots plus a snap-button inner pocket\nSnap-button flap closure\nLong (bifold) size, good for cash, cards and a phone-sized fit\nSuitable for men and women, and a good gift",
    image: [
      "/assets/longwallet/attractive-leather-wallet-v2-1.jpg",
      "/assets/longwallet/attractive-leather-wallet-v2-2.jpg",
      "/assets/longwallet/attractive-leather-wallet-v2-3.jpg",
    ],
    video: "/assets/longwallet/attractive-leather-wallet.mp4",
    color: "Navy",
    price: 6000,
    discountedPrice: 1000,
    stock: 11,
    reviews: generateReviews(2, "longwallet"),
  },
  {
    id: 4,
    title: "Brown Red Contrast Long Wallet",
    description:
      "Handcrafted long leather wallet in dark brown with bright red contrast stitching and a red suede-lined cash pocket. Features 8 card slots with curved access edges, dual full-length cash compartments for unfolded notes,mobile pocket and a secure antique-brass snap closure. Genuine leather, roomy traveler style, lifetime leather warranty.",
    image: [
      "/assets/longwallet/brown-red-long-wallet-1.jpg",
      "/assets/longwallet/brown-red-long-wallet-2.jpg",
      "/assets/longwallet/brown-red-long-wallet-3.jpg",
    ],
    color: "Brown / Red",
    price: 6800,
    discountedPrice: 300,
    stock: 19,
    reviews: generateReviews(4, "longwallet"),
  },
  {
    id: 6,
    title: "Ochre Snap Pocket Handcrafted Long Wallet",
    description:
      "Handcrafted long wallet in rich ochre honey pull-up leather with a rustic crazy-horse finish that lightens and darkens into a personal patina. Thick gold contrast saddle stitching frames every edge and pocket. Opens to a secure brass-snap coin pouch, an ID window with oval thumb cutout, a full-length cash compartment for unfolded notes, and six horizontal card slots arranged for high-capacity everyday carry. Closed it keeps a slim vertical silhouette with burnished rounded corners genuine leather, built for travelers and daily use, lifetime leather warranty, cash on delivery across Pakistan.",
    image: [
      "/assets/longwallet/ochre-snap-long-wallet-1.jpg",
      "/assets/longwallet/ochre-snap-long-wallet-2.jpg",
    ],
    video: "/assets/longwallet/ochre-snap-long-wallet.mp4",
    color: "Ochre",
    price: 8000,
    discountedPrice: 0,
    stock: 27,
    reviews: generateReviews(6, "longwallet"),
  },
  {
    id: 7,
    title: "Burgundy Snap Pocket Handcrafted Long Wallet",
    description:
      "Handcrafted long wallet in deep burgundy wine leather with a soft pull-up finish and thick tonal red saddle stitching along every edge and pocket. Opens to a brass-snap coin pouch, a vertical ID/card slot with thumb cutout, three stacked horizontal card slots, and dual full-length cash compartments that hold unfolded notes without crowding. Closed it keeps a slim rectangular silhouette with burnished rounded corners and a clean minimal face genuine leather that develops a richer patina with daily carry. Built for travelers and everyday use, lifetime leather warranty, cash on delivery across Pakistan.",
    image: [
      "/assets/longwallet/burgundy-snap-long-wallet-1.jpg",
      "/assets/longwallet/burgundy-snap-long-wallet-2.jpg",
    ],
    video: "/assets/longwallet/burgundy-snap-long-wallet.mp4",
    color: "Burgundy",
    price: 8000,
    discountedPrice: 0,
    stock: 18,
    reviews: generateReviews(7, "longwallet"),
  },
  {
    id: 8,
    title: "Black Crocodile Embossed Long Wallet",
    description:
      "Handcrafted long wallet in deep black leather with a bold crocodile-embossed exterior and smooth matte black interior panels. Thick tonal hand stitching frames the perimeter and every pocket. Opens to six horizontal card slots three on each side plus dual full-length cash and document compartments for unfolded notes. Premium textured face, clean burnished edges, and a solid traveler build meant to last. Genuine leather, lifetime leather warranty, cash on delivery across Pakistan.",
    image: [
      "/assets/longwallet/black-croc-long-wallet-v2-1.jpg",
      "/assets/longwallet/black-croc-long-wallet-v2-2.jpg",
    ],
    color: "Black",
    price: 7999,
    discountedPrice: 300,
    stock: 9,
    reviews: generateReviews(8, "longwallet"),
  },
  {
    id: 9,
    title: "Chocolate Dual-Snap Traveler Long Wallet",
    description:
      "Handcrafted long traveler wallet in deep chocolate crazy-horse leather with thick cream contrast stitching and an asymmetrical flap secured by dual antique-brass snaps. Opens to six tiered card slots three on each side with cognac-tan spine accents and full-length slip pockets for unfolded cash, phone, or documents. Includes a matching leather protective sleeve with diagonal opening. Burnished edges, personal emboss option shown, built for everyday and travel carry. Genuine leather, lifetime leather warranty, cash on delivery across Pakistan.",
    image: [
      "/assets/longwallet/chocolate-dual-snap-long-wallet-v2-1.jpg",
      "/assets/longwallet/chocolate-dual-snap-long-wallet-v2-2.jpg",
      "/assets/longwallet/chocolate-dual-snap-long-wallet-v2-3.jpg",
      "/assets/longwallet/chocolate-dual-snap-long-wallet-v2-4.jpg",
    ],
    video: "/assets/longwallet/chocolate-dual-snap-urdu-captions.mp4",
    color: "Chocolate Brown",
    price: 8999,
    discountedPrice: 0,
    stock: 26,
    reviews: generateReviews(9, "longwallet"),
  },
  {
    id: 3,
    title: "Original Leather Wallet",
    description:
      "Sleek design with quick-access card slot and cash compartment. Beautiful Look. Easy to Carry. 100% Leather. Best for use. Top to Bottom Lether ",
    image: [
      "/assets/longwallet/Gemini_Generated_Image_qp8oiqp8oiqp8oiq.jpg",
      "/assets/longwallet/Gemini_Generated_Image_r2ddlgr2ddlgr2dd.jpg",
    ],
    color: "Brown",
    price: 2900,
    discountedPrice: 300,
    stock: 28,
    reviews: generateReviews(3, "longwallet"),
  },
  {
    id: 5,
    title: "Cognac Green Stitch Long Wallet",
    description:
      "Premium cognac-brown leather long wallet with bold forest-green hand stitching. Opens to a red leather spine, document pocket for passport or notebook, and card slots with a clean traveler layout. Genuine leather, handcrafted finish, lifetime leather warranty.",
    image: [
      "/assets/longwallet/cognac-green-long-wallet-1.jpg",
      "/assets/longwallet/cognac-green-long-wallet-2.jpg",
    ],
    color: "Cognac / Green",
    price: 6300,
    discountedPrice: 300,
    stock: 10,
    reviews: generateReviews(5, "longwallet"),
  },
];
export default longwalletProducts;
